import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { editablePublicContent, legacyHomeIntroFields } from '../lib/website-fields.js';
import { websiteValueIssue } from '../lib/website-value.js';
import { createAuditEvent } from '../lib/audit-event.js';
import { getVerifiedStaff, requireStaffRoles } from '../lib/staff-access.js';

const fields = new Map([...Object.values(editablePublicContent).flatMap((page) => Object.values(page).flat()), ...legacyHomeIntroFields]
  .filter(({ kind }) => kind !== 'photo').map((field) => [field.id, field]));
const fieldIds = [...fields.keys()];

function editorialChanges(changes) {
  if (!changes || typeof changes !== 'object' || Array.isArray(changes)) return null;
  const entries = Object.entries(changes);
  if (!entries.length || entries.length > fields.size
    || entries.some(([id, value]) => !fields.has(id) || typeof value !== 'string'
      || value.length > 4000 || value.includes('\0') || websiteValueIssue(fields.get(id), value))) return null;
  return changes;
}

const filtered = (value) => Object.fromEntries(Object.entries(value ?? {}).filter(([id]) => fields.has(id)));

async function versionStorageAvailable(db) {
  const { rows: [row] } = await db.query("SELECT to_regclass('website_page_version') IS NOT NULL AS available");
  return row.available;
}

function recordVersion(db, revision, staffId, restoredFrom = null) {
  return db.query(`
    INSERT INTO website_page_version (revision, changes, recorded_by_staff_id, restored_from)
    SELECT $1, coalesce(jsonb_object_agg(field_id, field_value), '{}'::jsonb), $2, $3
    FROM website_page_publication
  `, [revision, staffId, restoredFrom]);
}

export function createWebsiteContentRouter(pool, verifyStaff) {
  const router = Router();
  router.use(verifyStaff, requireStaffRoles('admin'));
  router.get('/', async (_req, res) => {
    const { rows: [row] } = await pool.query(`
      SELECT revision,
        (SELECT jsonb_object_agg(field_id,field_value) FROM website_page_draft) AS drafts,
        (SELECT jsonb_object_agg(field_id,field_value) FROM website_page_publication) AS changes
      FROM website_content_state WHERE singleton
    `);
    const versions = await versionStorageAvailable(pool) ? (await pool.query(`
      SELECT revision AS id, recorded_at AS at, restored_from AS "restoredFrom"
      FROM website_page_version WHERE revision <= $1 ORDER BY revision DESC LIMIT 20
    `, [row.revision])).rows : null;
    res.json({ revision: row.revision, drafts: filtered(row.drafts), changes: filtered(row.changes), versions });
  });

  router.get('/versions/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1 || id > 2147483647 || !await versionStorageAvailable(pool)) {
      return res.status(404).json({ error: 'content_version_not_found' });
    }
    const { rows: [version] } = await pool.query('SELECT changes FROM website_page_version WHERE revision=$1', [id]);
    return version ? res.json({ changes: filtered(version.changes) })
      : res.status(404).json({ error: 'content_version_not_found' });
  });

  async function transact(req, res, action, operate) {
    const revision = req.body?.revision;
    if (!Number.isInteger(revision) || revision < 1 || revision >= 2147483647) {
      return res.status(400).json({ error: 'invalid_content_revision' });
    }
    const { staffId } = getVerifiedStaff(res);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const { rowCount } = await client.query(`
        UPDATE website_content_state SET revision=revision+1 WHERE singleton AND revision=$1
      `, [revision]);
      const { rows: [staff] } = await client.query('SELECT staff_user_id AS id FROM staff_user WHERE auth_subject=$1', [staffId]);
      if (!rowCount || !staff) {
        await client.query('ROLLBACK');
        return res.status(409).json({ error: 'content_changed' });
      }
      if (!await operate(client, staff.id, revision + 1)) {
        await client.query('ROLLBACK');
        return res.status(409).json({ error: 'no_valid_drafts' });
      }
      const event = createAuditEvent({
        actorId: staffId, requestId: randomUUID(), surface: 'admin', action,
        targetType: 'website_content', targetId: String(revision + 1), outcome: 'allowed',
      });
      await client.query('INSERT INTO staff_audit_event (request_id, occurred_at, event) VALUES ($1,$2,$3)',
        [event.requestId, event.occurredAt, event]);
      await client.query('COMMIT');
      return res.json({ revision: revision + 1 });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  router.put('/drafts', (req, res) => {
    const changes = editorialChanges(req.body?.changes);
    if (!changes) return res.status(400).json({ error: 'invalid_content_changes' });
    return transact(req, res, 'website.page_draft_saved', async (client, staffId) => {
      await client.query(`
        INSERT INTO website_page_draft (field_id, field_value, edited_by_staff_id)
        SELECT key,value,$2 FROM jsonb_each_text($1)
        ON CONFLICT (field_id) DO UPDATE SET field_value=EXCLUDED.field_value,
          edited_by_staff_id=EXCLUDED.edited_by_staff_id, edited_at=statement_timestamp()
      `, [changes, staffId]);
      return true;
    });
  });

  router.post('/publish', (req, res) => transact(req, res, 'website.pages_published', async (client, staffId, revision) => {
    const { rows } = await client.query(
      'SELECT field_id,field_value FROM website_page_draft WHERE field_id = ANY($1::text[])', [fieldIds]);
    if (!editorialChanges(Object.fromEntries(rows.map((field) => [field.field_id, field.field_value])))) return false;
    await client.query(`
      INSERT INTO website_page_publication (field_id,field_value,published_by_staff_id)
      SELECT field_id,field_value,$1 FROM website_page_draft WHERE field_id = ANY($2::text[])
      ON CONFLICT (field_id) DO UPDATE SET field_value=EXCLUDED.field_value,
        published_by_staff_id=EXCLUDED.published_by_staff_id, published_at=statement_timestamp()
    `, [staffId, fieldIds]);
    await client.query('DELETE FROM website_page_draft WHERE field_id = ANY($1::text[])', [fieldIds]);
    if (await versionStorageAvailable(client)) await recordVersion(client, revision, staffId);
    return true;
  }));

  router.post('/restore', (req, res) => {
    const id = req.body?.versionId;
    if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
      return res.status(400).json({ error: 'invalid_content_version' });
    }
    return transact(req, res, 'website.pages_restored', async (client, staffId, revision) => {
      if (!await versionStorageAvailable(client)) return false;
      const { rows: [version] } = await client.query(`
        SELECT changes FROM website_page_version WHERE revision=$1
          AND revision < (SELECT max(revision) FROM website_page_version)
          AND NOT EXISTS (SELECT 1 FROM website_page_draft WHERE field_id = ANY($2::text[]))
      `, [id, fieldIds]);
      if (!version) return false;
      const changes = filtered(version.changes);
      if (Object.keys(changes).length && !editorialChanges(changes)) return false;
      await client.query('DELETE FROM website_page_publication WHERE field_id = ANY($1::text[])', [fieldIds]);
      await client.query(`
        INSERT INTO website_page_publication (field_id, field_value, published_by_staff_id)
        SELECT key, value, $2 FROM jsonb_each_text($1)
      `, [changes, staffId]);
      await recordVersion(client, revision, staffId, id);
      return true;
    });
  });

  router.delete('/drafts', (req, res) => transact(req, res, 'website.page_drafts_discarded', async (client) => {
    const { rowCount } = await client.query('DELETE FROM website_page_draft WHERE field_id = ANY($1::text[])', [fieldIds]);
    return rowCount > 0;
  }));
  return router;
}

export async function readPublishedContent(pool) {
  const { rows } = await pool.query('SELECT field_id,field_value FROM website_page_publication');
  return { changes: filtered(Object.fromEntries(rows.map((field) => [field.field_id, field.field_value]))) };
}
