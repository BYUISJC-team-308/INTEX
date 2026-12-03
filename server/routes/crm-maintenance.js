import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { createAuditEvent } from '../lib/audit-event.js';
import { identifier, secondaryEmailAvailable } from '../lib/crm-contacts.js';
import { normalizeContactPhone } from '../lib/contact-phone.js';
import { normalizeInquiryEmail } from '../lib/inquiry-protection.js';
import { getVerifiedStaff, requireStaffRoles } from '../lib/staff-access.js';

function text(value, limit) {
  return typeof value === 'string' && !value.includes('\0') && value.length <= limit ? value.trim() : null;
}

async function profile(db, body) {
  const name = text(body?.name, 120);
  const country = text(body?.country, 80);
  const region = text(body?.region ?? '', 80);
  const phone = normalizeContactPhone(body?.phone ?? '');
  const secondary = body?.secondaryEmail;
  const secondaryEmail = secondary === undefined ? undefined
    : typeof secondary === 'string' && !secondary.trim() ? null : normalizeInquiryEmail(secondary);
  if (!name || !country || region === null) return { error: 'invalid_contact' };
  if (phone === undefined) return { error: 'invalid_phone' };
  if (secondary !== undefined && secondaryEmail === null && (typeof secondary !== 'string' || secondary.trim())) {
    return { error: 'invalid_secondary_email' };
  }
  if (secondary !== undefined && !await secondaryEmailAvailable(db)) {
    return { error: 'secondary_email_unavailable', status: 503 };
  }
  return { name, phone, country, region: region || 'Not specified', secondaryEmail };
}

async function audited(pool, res, action, targetType, operation, status = 200) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const row = await operation(client);
    if (!row) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'record_changed' });
    }
    const event = createAuditEvent({
      actorId: getVerifiedStaff(res).staffId, requestId: randomUUID(), surface: 'admin',
      action, targetType, targetId: String(row.id), outcome: 'allowed',
    });
    await client.query('INSERT INTO staff_audit_event (request_id, occurred_at, event) VALUES ($1,$2,$3)',
      [event.requestId, event.occurredAt, event]);
    await client.query('COMMIT');
    return res.status(status).json(row);
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === '23505') return res.status(409).json({ error: 'duplicate_contact' });
    throw error;
  } finally {
    client.release();
  }
}

async function locationId(client, country, region) {
  const { rows } = await client.query(`
    INSERT INTO country_state (country,state_province) VALUES ($1,$2)
    ON CONFLICT (country,state_province) DO UPDATE SET country=EXCLUDED.country RETURNING location_id
  `, [country, region]);
  return rows[0].location_id;
}

export function createCrmMaintenanceRouter(pool) {
  const router = Router();
  const edit = requireStaffRoles('admin', 'editor');
  const admin = requireStaffRoles('admin');

  router.post('/contacts', edit, async (req, res) => {
    const email = normalizeInquiryEmail(req.body?.email);
    if (!email) return res.status(400).json({ error: 'invalid_contact' });
    const fields = await profile(pool, req.body);
    if (fields.error) return res.status(fields.status ?? 400).json({ error: fields.error });
    const { name, phone, country, region, secondaryEmail } = fields;
    return audited(pool, res, 'crm.contact_create', 'supporter', async (client) => {
      const location = await locationId(client, country, region);
      const saveSecondary = secondaryEmail !== undefined;
      const { rows } = await client.query(`
        INSERT INTO supporter (email,full_name,phone,location_id${saveSecondary ? ',secondary_email' : ''})
        VALUES ($1,$2,$3,$4${saveSecondary ? ',$5' : ''})
        RETURNING supporter_id AS id, crm_revision AS revision
      `, saveSecondary ? [email, name, phone, location, secondaryEmail] : [email, name, phone, location]);
      return rows[0];
    }, 201);
  });

  router.patch('/contacts/:id/profile', edit, async (req, res) => {
    const id = identifier(req.params.id);
    const revision = identifier(req.body?.revision);
    if (!id || !revision) return res.status(400).json({ error: 'invalid_contact' });
    const fields = await profile(pool, req.body);
    if (fields.error) return res.status(fields.status ?? 400).json({ error: fields.error });
    const { name, phone, country, region, secondaryEmail } = fields;
    return audited(pool, res, 'crm.contact_update', 'supporter', async (client) => {
      const location = await locationId(client, country, region);
      const values = [id, revision, name, phone, location, req.body.phone !== undefined];
      const saveSecondary = secondaryEmail !== undefined;
      if (saveSecondary) values.push(secondaryEmail);
      const { rows } = await client.query(`
        UPDATE supporter SET full_name=$3, phone=CASE WHEN $6 THEN $4 ELSE phone END,
          location_id=$5, crm_revision=crm_revision+1${saveSecondary ? ', secondary_email=$7' : ''}
        WHERE supporter_id=$1 AND crm_revision=$2 RETURNING supporter_id AS id, crm_revision AS revision
      `, values);
      return rows[0];
    });
  });

  router.patch('/contacts/:id/archive', admin, (req, res) => {
    const id = identifier(req.params.id);
    const revision = identifier(req.body?.revision);
    const archived = req.body?.archived;
    if (!id || !revision || typeof archived !== 'boolean') return res.status(400).json({ error: 'invalid_contact' });
    return audited(pool, res, archived ? 'crm.contact_archive' : 'crm.contact_restore', 'supporter', async (client) => {
      const { rows } = await client.query(`
        UPDATE supporter SET archived_at = CASE WHEN $3 THEN statement_timestamp() ELSE NULL END,
          crm_revision=crm_revision+1 WHERE supporter_id=$1 AND crm_revision=$2
          AND ((archived_at IS NOT NULL) <> $3) RETURNING supporter_id AS id, crm_revision AS revision
      `, [id, revision, archived]);
      return rows[0];
    });
  });

  router.patch('/contacts/:id/notes/:item', edit, (req, res) => {
    const id = identifier(req.params.id);
    const item = identifier(req.params.item);
    const revision = identifier(req.body?.revision);
    const body = text(req.body?.text, 4000);
    if (!id || !item || !revision || !body) return res.status(400).json({ error: 'invalid_note' });
    const { staffId, role } = getVerifiedStaff(res);
    return audited(pool, res, 'crm.note_update', 'supporter_note', async (client) => {
      const { rows } = await client.query(`
        UPDATE supporter_note n SET note_text=$4,revision=n.revision+1
        FROM staff_user s WHERE n.supporter_id=$1 AND n.note_id=$2 AND n.revision=$3
          AND s.staff_user_id=n.author_staff_id AND ($5 OR s.auth_subject=$6) RETURNING n.note_id AS id
      `, [id, item, revision, body, role === 'admin', staffId]);
      return rows[0];
    });
  });

  router.patch('/contacts/:id/additional-contacts/:item', edit, (req, res) => {
    const id = identifier(req.params.id);
    const item = identifier(req.params.item);
    const revision = identifier(req.body?.revision);
    const name = text(req.body?.name, 120);
    const phone = normalizeContactPhone(req.body?.phone ?? '');
    const role = text(req.body?.role ?? '', 120);
    const rawEmail = text(req.body?.email ?? '', 254);
    const email = rawEmail ? normalizeInquiryEmail(rawEmail) : null;
    if (phone === undefined) return res.status(400).json({ error: 'invalid_phone' });
    if (!id || !item || !revision || !name || role === null || rawEmail === null
      || (rawEmail && (!email || email.length > 254))) return res.status(400).json({ error: 'invalid_additional_contact' });
    return audited(pool, res, 'crm.additional_contact_update', 'supporter_contact', async (client) => {
      const { rows } = await client.query(`
        UPDATE supporter_contact SET contact_name=$4,contact_email=$5,contact_phone=CASE WHEN $8 THEN $6 ELSE contact_phone END,
          contact_role=$7,revision=revision+1
        WHERE supporter_id=$1 AND contact_id=$2 AND revision=$3 RETURNING contact_id AS id
      `, [id, item, revision, name, email, phone, role || null, req.body.phone !== undefined]);
      return rows[0];
    });
  });

  // These identifiers are internal constants, never derived from request parameters.
  for (const [collection, table, key, action] of [
    ['notes', 'supporter_note', 'note_id', 'crm.note_delete'],
    ['additional-contacts', 'supporter_contact', 'contact_id', 'crm.additional_contact_delete'],
  ]) {
    router.delete(`/contacts/:id/${collection}/:item`, admin, (req, res) => {
      const id = identifier(req.params.id);
      const item = identifier(req.params.item);
      const revision = identifier(req.body?.revision);
      if (!id || !item || !revision) return res.status(400).json({ error: 'invalid_record' });
      return audited(pool, res, action, table, async (client) => {
        const { rows } = await client.query(
          `DELETE FROM ${table} WHERE supporter_id=$1 AND ${key}=$2 AND revision=$3 RETURNING ${key} AS id`,
          [id, item, revision],
        );
        return rows[0];
      });
    });
  }
  return router;
}
