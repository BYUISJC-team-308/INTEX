import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { getVerifiedStaff, requireStaffRoles } from '../lib/staff-access.js';
import { createAuditEvent } from '../lib/audit-event.js';
import { availableRelationshipStatuses, contactCsv, contactDetails, crmFilters, identifier, inquiryTypes, listContacts, listInquiryFollowUps, responseChannels, secondaryEmailAvailable, statuses } from '../lib/crm-contacts.js';
import { parseInquiry, saveInquiry } from '../lib/crm-intake.js';
import { normalizeInquiryEmail, normalizeInquiryRetryKey } from '../lib/inquiry-protection.js';
import { createInquiryNotificationOutbox } from '../lib/inquiry-outbox.js';
import { createCrmMaintenanceRouter } from './crm-maintenance.js';
import { normalizeContactPhone } from '../lib/contact-phone.js';

export function createInquiryRouter(pool, rateLimiter, { notificationsEnabled = false } = {}) {
  if (typeof rateLimiter?.consume !== 'function') {
    throw new TypeError('Public inquiry intake requires a shared rate limiter');
  }
  const router = Router();
  router.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  router.get('/status', (_req, res) => res.json({ available: true }));
  router.post('/', async (req, res) => {
    try {
      // Count malformed submissions too. No raw email or request body enters the limiter store.
      const result = await rateLimiter.consume(normalizeInquiryEmail(req.body?.email));
      if (typeof result?.allowed !== 'boolean') throw new TypeError('Invalid rate decision');
      if (!result.allowed) {
        const seconds = Math.max(1, Math.ceil(result.retryAfterMs / 1_000));
        if (!Number.isFinite(seconds)) throw new TypeError('Invalid retry interval');
        return res.set('Retry-After', String(seconds)).status(429).json({ error: 'rate_limited' });
      }
    } catch {
      return res.status(503).json({ error: 'inquiry_unavailable' });
    }
    const key = normalizeInquiryRetryKey(req.get('Idempotency-Key'));
    let inquiry;
    try {
      if (!key) throw new TypeError();
      inquiry = parseInquiry(req.body);
    } catch {
      return res.status(400).json({ error: 'invalid_inquiry' });
    }
    try {
      const saved = await saveInquiry(pool, inquiry, key, { notificationsEnabled });
      if (!saved) return res.status(409).json({ error: 'inquiry_retry_conflict' });
      return res.status(saved.replay ? 200 : 201).json({ received: true });
    } catch {
      // Database diagnostics can include submitted values. Keep them out of public responses and app logs.
      return res.status(503).json({ error: 'inquiry_unavailable' });
    }
  });
  return router;
}

export function createCrmRouter(pool, verifyStaff, { notificationsEnabled = false } = {}) {
  const router = Router();
  const read = requireStaffRoles('admin', 'editor', 'viewer');
  const edit = requireStaffRoles('admin', 'editor');
  const admin = requireStaffRoles('admin');
  async function auditedWrite(res, action, targetType, targetId, sql, values, afterWrite) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const result = await client.query(sql, values);
      if (result.rowCount) {
        if (afterWrite) await afterWrite(client, result);
        const event = createAuditEvent({ requestId: randomUUID(), actorId: getVerifiedStaff(res).staffId,
          surface: 'admin', action, targetType, targetId: String(targetId), outcome: 'allowed' });
        await client.query('INSERT INTO staff_audit_event (request_id, occurred_at, event) VALUES ($1, $2, $3)',
          [event.requestId, event.occurredAt, event]);
      }
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
  router.use(verifyStaff);
  router.use(createCrmMaintenanceRouter(pool));
  router.get('/options', read, async (_req, res) => {
    const [owners, pillars, supportsSecondaryEmail, relationshipStatuses] = await Promise.all([
      pool.query('SELECT staff_user_id AS id, staff_name AS name FROM staff_user WHERE auth_subject IS NOT NULL ORDER BY staff_name, staff_user_id'),
      pool.query('SELECT pillar_id AS id, pillar_name AS name FROM pillar ORDER BY pillar_name'),
      secondaryEmailAvailable(pool),
      availableRelationshipStatuses(pool),
    ]);
    const { role } = getVerifiedStaff(res);
    res.json({ owners: owners.rows, pillars: pillars.rows, statuses: relationshipStatuses, types: inquiryTypes,
      canEdit: role !== 'viewer', canExport: role === 'admin', supportsSecondaryEmail });
  });
  async function sendContacts(query, res) {
    const filters = crmFilters(query);
    const offset = query.offset === undefined ? 0 : identifier(query.offset);
    const contactId = query.contactId === undefined ? null : identifier(query.contactId);
    if (!filters || offset === null || (query.contactId !== undefined && !contactId)) {
      return res.status(400).json({ error: 'invalid_filters' });
    }
    if (query.archived !== undefined && !['yes', 'no'].includes(query.archived)) {
      return res.status(400).json({ error: 'invalid_filters' });
    }
    const contacts = await listContacts(pool, filters, 51, offset, contactId, query.archived === 'yes');
    return res.json({ contacts: contacts.slice(0, 50), next: contacts.length > 50 ? offset + 50 : null });
  }
  router.get('/contacts', read, (req, res) => sendContacts({ ...req.query, search: '' }, res));
  // Use a JSON body for search terms so names and email addresses stay out of request URLs.
  router.post('/contacts/search', read, (req, res) => sendContacts(req.body ?? {}, res));
  router.get('/inquiries/new', read, async (_req, res) => {
    const { rows } = await pool.query(`
      SELECT contacts.*, sum(count) OVER ()::integer AS awaiting FROM (
        SELECT DISTINCT ON (s.supporter_id) i.inquiry_id AS id, s.supporter_id AS "contactId", s.full_name AS name,
          i.inquiry_type AS type, i.submitted_at AS "submittedAt",
          count(*) OVER (PARTITION BY s.supporter_id)::integer AS count
        FROM inquiry i JOIN supporter s USING (supporter_id)
        WHERE i.first_staff_response_at IS NULL
        ORDER BY s.supporter_id, i.submitted_at DESC, i.inquiry_id DESC
      ) contacts ORDER BY "submittedAt" DESC, id DESC LIMIT 5
    `);
    // Count every unanswered inquiry before limiting the preview to five contacts.
    return res.json({ awaiting: rows[0]?.awaiting ?? 0, inquiries: rows.map(({ awaiting, ...inquiry }) => inquiry) });
  });
  router.get('/inquiries/follow-up', read, async (req, res) => {
    const { view = 'all', type } = req.query;
    const types = type === undefined ? [] : Array.isArray(type) ? type : [type];
    const offset = req.query.offset === undefined ? 0 : identifier(req.query.offset);
    if (!['all', 'mine', 'unassigned', 'overdue'].includes(view) || offset === null
      || types.length > inquiryTypes.length || types.some((value) => !inquiryTypes.includes(value))) {
      return res.status(400).json({ error: 'invalid_filters' });
    }
    const [rows, { rows: [totals] }] = await Promise.all([
      listInquiryFollowUps(pool, view, getVerifiedStaff(res).staffId, 26, offset, types),
      pool.query('SELECT count(*)::integer AS awaiting FROM inquiry WHERE first_staff_response_at IS NULL'),
    ]);
    return res.json({ inquiries: rows.slice(0, 25), next: rows.length > 25 ? offset + 25 : null, awaiting: totals.awaiting });
  });
  router.post('/export', requireStaffRoles('admin'), async (req, res) => {
    const filters = crmFilters(req.body ?? {});
    if (!filters) return res.status(400).json({ error: 'invalid_filters' });
    const rows = await listContacts(pool, filters, 5001);
    if (rows.length > 5000) return res.status(422).json({ error: 'narrow_export' });
    const event = createAuditEvent({ requestId: randomUUID(), actorId: getVerifiedStaff(res).staffId,
      surface: 'admin', action: 'crm.export', targetType: 'supporter', outcome: 'allowed' });
    // A download is issued only after the audit record is durable.
    await pool.query('INSERT INTO staff_audit_event (request_id, occurred_at, event) VALUES ($1, $2, $3)',
      [event.requestId, event.occurredAt, event]);
    return res.attachment('crm-contacts.csv').type('text/csv').send(contactCsv(rows));
  });
  router.get('/contacts/:id', read, async (req, res) => {
    const id = identifier(req.params.id);
    if (!id) return res.status(400).json({ error: 'invalid_contact' });
    const details = await contactDetails(pool, id, getVerifiedStaff(res).staffId);
    return details ? res.json(details) : res.status(404).json({ error: 'contact_not_found' });
  });
  router.patch('/contacts/:id', edit, async (req, res) => {
    const id = identifier(req.params.id);
    const { ownerId, revision, status } = req.body ?? {};
    if (!id || !identifier(revision) || !statuses.includes(status) || (ownerId !== null && !identifier(ownerId))) {
      return res.status(400).json({ error: 'invalid_contact' });
    }
    const result = await auditedWrite(res, 'crm.contact_update', 'supporter', id, `
      UPDATE supporter SET owner_staff_id = $3, crm_status = $4, crm_revision = crm_revision + 1
      WHERE supporter_id = $1 AND crm_revision = $2 AND ($3::int IS NULL OR owner_staff_id = $3 OR EXISTS (
        SELECT 1 FROM staff_user WHERE staff_user_id = $3 AND auth_subject IS NOT NULL
      )) RETURNING crm_revision AS revision
    `, [id, revision, ownerId, status], notificationsEnabled && ownerId ? async (client) => {
      const { rows: [owner] } = await client.query(`
        SELECT staff_user_id AS id, staff_email AS email FROM staff_user
        WHERE staff_user_id = $1 AND auth_subject IS NOT NULL AND access_role IS NOT NULL
      `, [ownerId]);
      if (!owner) return;
      const { rows: inquiries } = await client.query(`
        SELECT i.inquiry_id AS id FROM inquiry i
        JOIN inquiry_notification_outbox ack ON ack.inquiry_id = i.inquiry_id::text
          AND ack.kind = 'acknowledgment'
        WHERE i.supporter_id = $1 AND i.first_staff_response_at IS NULL
      `, [id]);
      const outbox = createInquiryNotificationOutbox(client);
      for (const inquiry of inquiries) await outbox.enqueueStaffAlert({
        inquiryId: String(inquiry.id), assignedStaffId: String(owner.id), assignedStaffEmail: owner.email,
      });
    } : null);
    return result.rowCount ? res.json(result.rows[0]) : res.status(409).json({ error: 'contact_changed' });
  });
  router.post('/contacts/:id/notes', edit, async (req, res) => {
    const id = identifier(req.params.id);
    const text = boundedText(req.body?.text, 4000);
    if (!id || !text) return res.status(400).json({ error: 'invalid_note' });
    const { rowCount } = await auditedWrite(res, 'crm.note_create', 'supporter', id, `
      INSERT INTO supporter_note (supporter_id, author_staff_id, note_text)
      SELECT s.supporter_id, staff.staff_user_id, $3 FROM supporter s CROSS JOIN staff_user staff
      WHERE s.supporter_id = $1 AND staff.auth_subject = $2
    `, [id, getVerifiedStaff(res).staffId, text]);
    return rowCount ? res.status(201).json({ saved: true }) : res.status(409).json({ error: 'contact_or_staff_unavailable' });
  });
  router.get('/contacts/:id/note-drafts', edit, async (req, res) => {
    const id = identifier(req.params.id);
    if (!id) return res.status(400).json({ error: 'invalid_contact' });
    const { staffId, role } = getVerifiedStaff(res);
    const { rows } = await pool.query(`
      SELECT d.draft_id AS id, d.note_text AS text, s.staff_name AS author, d.xmin::text AS version
      FROM crm_note_draft d JOIN staff_user s ON s.staff_user_id = d.author_staff_id
      WHERE d.supporter_id = $1 AND d.applied_at IS NULL AND ($2 OR s.auth_subject = $3)
      ORDER BY d.draft_id DESC
    `, [id, role === 'admin', staffId]);
    return res.json({ drafts: rows });
  });
  router.post('/contacts/:id/note-drafts', edit, async (req, res) => {
    const id = identifier(req.params.id);
    const text = boundedText(req.body?.text, 4000);
    if (!id || !text) return res.status(400).json({ error: 'invalid_note' });
    const { rowCount } = await auditedWrite(res, 'crm.note_draft_create', 'supporter', id, `
      INSERT INTO crm_note_draft (supporter_id, author_staff_id, note_text)
      SELECT c.supporter_id, s.staff_user_id, $3 FROM supporter c CROSS JOIN staff_user s
      WHERE c.supporter_id = $1 AND s.auth_subject = $2
    `, [id, getVerifiedStaff(res).staffId, text]);
    return rowCount ? res.status(201).json({ saved: true }) : res.status(409).json({ error: 'contact_or_staff_unavailable' });
  });
  // The transaction ID is an opaque edit token. Match the current pending
  // version in the same statement as edit, discard or approval.
  function draftTarget(req) {
    const id = identifier(req.params.id);
    const draftId = identifier(req.params.draftId);
    const version = req.body?.version;
    return id && draftId && typeof version === 'string' && /^\d{1,10}$/.test(version)
      ? [id, draftId, version] : null;
  }

  router.patch('/contacts/:id/note-drafts/:draftId', edit, async (req, res) => {
    const target = draftTarget(req);
    const text = boundedText(req.body?.text, 4000);
    if (!target || !text) return res.status(400).json({ error: 'invalid_note' });
    const { staffId, role } = getVerifiedStaff(res);
    const { rowCount } = await auditedWrite(res, 'crm.note_draft_update', 'crm_note_draft', target[1], `
      UPDATE crm_note_draft d SET note_text = $4
      FROM staff_user s WHERE d.supporter_id = $1 AND d.draft_id = $2 AND d.xmin::text = $3
        AND d.applied_at IS NULL AND s.staff_user_id = d.author_staff_id
        AND ($5 OR s.auth_subject = $6)
    `, [...target, text, role === 'admin', staffId]);
    return rowCount ? res.json({ saved: true }) : res.status(409).json({ error: 'note_draft_unavailable' });
  });

  router.delete('/contacts/:id/note-drafts/:draftId', edit, async (req, res) => {
    const target = draftTarget(req);
    if (!target) return res.status(400).json({ error: 'invalid_note' });
    const { staffId, role } = getVerifiedStaff(res);
    const { rowCount } = await auditedWrite(res, 'crm.note_draft_discard', 'crm_note_draft', target[1], `
      DELETE FROM crm_note_draft d USING staff_user s
      WHERE d.supporter_id = $1 AND d.draft_id = $2 AND d.xmin::text = $3
        AND d.applied_at IS NULL AND s.staff_user_id = d.author_staff_id
        AND ($4 OR s.auth_subject = $5)
    `, [...target, role === 'admin', staffId]);
    return rowCount ? res.status(204).end() : res.status(409).json({ error: 'note_draft_unavailable' });
  });

  router.post('/contacts/:id/note-drafts/:draftId/approve', admin, async (req, res) => {
    const target = draftTarget(req);
    if (!target) return res.status(400).json({ error: 'invalid_note' });
    const { rowCount } = await auditedWrite(res, 'crm.note_draft_approve', 'supporter', target[0], `
      WITH applied AS (
        UPDATE crm_note_draft d SET applied_by_staff_id = s.staff_user_id, applied_at = statement_timestamp()
        FROM staff_user s WHERE d.supporter_id = $1 AND d.draft_id = $2 AND d.xmin::text = $3 AND d.applied_at IS NULL
          AND s.auth_subject = $4 RETURNING supporter_id, author_staff_id, note_text
      )
      INSERT INTO supporter_note (supporter_id, author_staff_id, note_text) SELECT * FROM applied
    `, [...target, getVerifiedStaff(res).staffId]);
    return rowCount ? res.status(201).json({ saved: true }) : res.status(409).json({ error: 'note_draft_unavailable' });
  });
  router.post('/contacts/:id/additional-contacts', edit, async (req, res) => {
    const id = identifier(req.params.id);
    const { name, email = '', phone = '', role = '' } = req.body ?? {};
    const canonicalEmail = email === '' ? null : normalizeInquiryEmail(email);
    const canonicalPhone = normalizeContactPhone(phone);
    if (canonicalPhone === undefined) return res.status(400).json({ error: 'invalid_phone' });
    if (!id || !boundedText(name, 120) || (email !== '' && !canonicalEmail)
      || typeof role !== 'string' || (role !== '' && !boundedText(role, 120))) {
      return res.status(400).json({ error: 'invalid_additional_contact' });
    }
    const { rowCount } = await auditedWrite(res, 'crm.additional_contact_create', 'supporter', id, `
      INSERT INTO supporter_contact (supporter_id, contact_name, contact_email, contact_phone, contact_role)
      SELECT supporter_id, $2, $3, $4, $5 FROM supporter WHERE supporter_id = $1
    `, [id, name.trim(), canonicalEmail, canonicalPhone, role.trim() || null]);
    return rowCount ? res.status(201).json({ saved: true }) : res.status(404).json({ error: 'contact_not_found' });
  });
  router.post('/contacts/:id/inquiries/:inquiryId/responded', edit, async (req, res) => {
    const id = identifier(req.params.id);
    const inquiryId = identifier(req.params.inquiryId);
    const { channel = 'other' } = req.body ?? {};
    if (!id || !inquiryId || !responseChannels.includes(channel)) {
      return res.status(400).json({ error: 'invalid_inquiry' });
    }
    const { rowCount } = await auditedWrite(res, 'crm.inquiry_responded', 'inquiry', inquiryId, `
      UPDATE inquiry i SET
        first_staff_response_at = statement_timestamp(),
        first_staff_response_by = staff.staff_user_id,
        first_staff_response_channel = $4
      FROM staff_user staff
      WHERE i.supporter_id = $1 AND i.inquiry_id = $2 AND staff.auth_subject = $3
        AND i.submitted_at <= statement_timestamp() AND i.first_staff_response_at IS NULL
    `, [id, inquiryId, getVerifiedStaff(res).staffId, channel]);
    if (rowCount) return res.status(204).end();
    const existing = await pool.query(`
      SELECT 1 FROM inquiry WHERE supporter_id = $1 AND inquiry_id = $2
        AND first_staff_response_at IS NOT NULL
    `, [id, inquiryId]);
    return existing.rowCount ? res.status(204).end() : res.status(404).json({ error: 'inquiry_not_found' });
  });
  return router;
}

function boundedText(value, limit) {
  return typeof value === 'string' && value.length <= limit && !value.includes('\0') && value.trim();
}
