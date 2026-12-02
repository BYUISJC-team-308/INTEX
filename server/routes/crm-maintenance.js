import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { createAuditEvent } from '../lib/audit-event.js';
import { identifier } from '../lib/crm-contacts.js';
import { normalizeInquiryEmail } from '../lib/inquiry-protection.js';
import { getVerifiedStaff, requireStaffRoles } from '../lib/staff-access.js';

function text(value, limit) {
  return typeof value === 'string' && !value.includes('\0') && value.length <= limit ? value.trim() : null;
}

function profile(body) {
  const name = text(body?.name, 120);
  const phone = text(body?.phone ?? '', 30);
  const country = text(body?.country, 80);
  const region = text(body?.region ?? '', 80);
  return name && country && phone !== null && region !== null
    ? [name, phone || null, country, region || 'Not specified'] : null;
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

  router.post('/contacts', edit, (req, res) => {
    const fields = profile(req.body);
    const email = normalizeInquiryEmail(req.body?.email);
    if (!fields || !email || email.length > 254) return res.status(400).json({ error: 'invalid_contact' });
    const [name, phone, country, region] = fields;
    return audited(pool, res, 'crm.contact_create', 'supporter', async (client) => {
      const location = await locationId(client, country, region);
      const { rows } = await client.query(`
        INSERT INTO supporter (email,full_name,phone,location_id) VALUES ($1,$2,$3,$4)
        RETURNING supporter_id AS id, crm_revision AS revision
      `, [email, name, phone, location]);
      return rows[0];
    }, 201);
  });

  router.patch('/contacts/:id/profile', edit, (req, res) => {
    const id = identifier(req.params.id);
    const revision = identifier(req.body?.revision);
    const fields = profile(req.body);
    if (!id || !revision || !fields) return res.status(400).json({ error: 'invalid_contact' });
    const [name, phone, country, region] = fields;
    return audited(pool, res, 'crm.contact_update', 'supporter', async (client) => {
      const location = await locationId(client, country, region);
      const { rows } = await client.query(`
        UPDATE supporter SET full_name=$3,phone=$4,location_id=$5,crm_revision=crm_revision+1
        WHERE supporter_id=$1 AND crm_revision=$2 RETURNING supporter_id AS id, crm_revision AS revision
      `, [id, revision, name, phone, location]);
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
    const phone = text(req.body?.phone ?? '', 30);
    const role = text(req.body?.role ?? '', 120);
    const rawEmail = text(req.body?.email ?? '', 254);
    const email = rawEmail ? normalizeInquiryEmail(rawEmail) : null;
    if (!id || !item || !revision || !name || phone === null || role === null || rawEmail === null
      || (rawEmail && (!email || email.length > 254))) return res.status(400).json({ error: 'invalid_additional_contact' });
    return audited(pool, res, 'crm.additional_contact_update', 'supporter_contact', async (client) => {
      const { rows } = await client.query(`
        UPDATE supporter_contact SET contact_name=$4,contact_email=$5,contact_phone=$6,contact_role=$7,revision=revision+1
        WHERE supporter_id=$1 AND contact_id=$2 AND revision=$3 RETURNING contact_id AS id
      `, [id, item, revision, name, email, phone || null, role || null]);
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
