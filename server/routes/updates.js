import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { createAuditEvent } from '../lib/audit-event.js';
import { getVerifiedStaff, requireStaffRoles } from '../lib/staff-access.js';
import { readPublishedStories } from './website-stories.js';
import {
  SAMPLE_UPDATES,
  createInMemoryUpdatesStore,
  storyUpdateSummary,
  toPublicUpdate,
  updatePublishIssue,
  validateUpdateDraft,
} from '../lib/website-updates.js';

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const POSITIVE_INT = /^[1-9]\d{0,9}$/;

function noStore(_req, res, next) {
  res.set('Cache-Control', 'no-store');
  next();
}

function mapDbRow(row) {
  return {
    id: row.update_id,
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt || '',
    body: row.body,
    pillar: row.pillar || null,
    coverImageUrl: row.cover_image_url || null,
    coverImageAlt: row.cover_image_alt || null,
    coverImageCaption: row.cover_image_caption || null,
    coverImageFocal: row.cover_image_focal || 'center 50%',
    coverImageConsentStatus: row.cover_image_consent_status || 'not_required',
    status: row.status,
    isSample: Boolean(row.is_sample),
    publishedAt: row.published_at ? new Date(row.published_at).toISOString() : null,
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : null,
    revision: Number(row.revision || 1),
  };
}

async function ensureSampleUpdatesSeeded(pool) {
  const { rows: [{ count }] } = await pool.query('SELECT count(*)::int AS count FROM website_update');
  if (count > 0) return;
  for (const sample of SAMPLE_UPDATES) {
    await pool.query(
      `INSERT INTO website_update (
        slug, title, excerpt, body, pillar, cover_image_url, cover_image_alt,
        cover_image_caption, cover_image_focal, cover_image_consent_status,
        status, is_sample, published_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'published',TRUE,$11)
      ON CONFLICT (slug) DO NOTHING`,
      [
        sample.slug, sample.title, sample.excerpt, sample.body, sample.pillar,
        sample.coverImageUrl, sample.coverImageAlt, sample.coverImageCaption,
        sample.coverImageFocal, sample.coverImageConsentStatus, sample.publishedAt,
      ]
    );
  }
}

async function tableExists(pool) {
  if (!pool) return false;
  try {
    const { rows } = await pool.query("SELECT to_regclass('public.website_update') AS tbl");
    return Boolean(rows[0]?.tbl);
  } catch {
    return false;
  }
}

export function createPublicUpdatesRouter({ pool = null, storyPool = null, fallbackStore = createInMemoryUpdatesStore() } = {}) {
  const router = Router();
  router.use(noStore);

  router.get('/', async (req, res) => {
    const page = POSITIVE_INT.test(String(req.query.page || '')) ? Number(req.query.page) : 1;
    const pageSize = 10;
    try {
      const hasTable = await tableExists(pool);
      const stories = storyPool && req.query.includePosts !== '0'
        ? await readPublishedStories(storyPool, 'blog') : [];
      if (!hasTable && stories.length === 0) return res.json(fallbackStore.listPublic({ page, pageSize }));

      const fallback = !hasTable ? fallbackStore.listPublic({ pageSize: Number.MAX_SAFE_INTEGER }).updates : [];
      let classicTotal = fallback.length;
      if (hasTable) {
        await ensureSampleUpdatesSeeded(pool);
        const { rows: [count] } = await pool.query(
          "SELECT count(*)::int AS total FROM website_update WHERE status = 'published'"
        );
        classicTotal = count.total;
      }
      const total = classicTotal + stories.length;
      const totalPages = Math.max(1, Math.ceil(total / pageSize));
      const safePage = Math.min(Math.max(1, page), totalPages);
      const offset = (safePage - 1) * pageSize;
      // Each story can move a classic update back one place in the combined list.
      const start = hasTable ? Math.max(0, offset - stories.length) : 0;
      let updates = fallback;
      if (hasTable) {
        const { rows } = await pool.query(
          `SELECT * FROM website_update WHERE status = 'published'
           ORDER BY published_at DESC NULLS LAST, update_id DESC LIMIT $1 OFFSET $2`,
          [offset + pageSize - start, start]
        );
        updates = rows.map(mapDbRow).map(toPublicUpdate);
      }
      const pageStart = offset - start;
      const combined = [...updates, ...stories.map(storyUpdateSummary)]
        .sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''));
      return res.json({ available: true, updates: combined.slice(pageStart, pageStart + pageSize), total, page: safePage, totalPages });
    } catch {
      return res.status(503).json({ error: 'updates_unavailable' });
    }
  });

  router.get('/:slug', async (req, res) => {
    const slug = String(req.params.slug || '').trim().toLowerCase();
    if (!SLUG_RE.test(slug)) return res.status(404).json({ error: 'update_not_found' });
    try {
      if (await tableExists(pool)) {
        await ensureSampleUpdatesSeeded(pool);
        const { rows } = await pool.query(
          "SELECT * FROM website_update WHERE slug = $1 AND status = 'published' LIMIT 1",
          [slug]
        );
        if (!rows.length) return res.status(404).json({ error: 'update_not_found' });
        return res.json({ update: toPublicUpdate(mapDbRow(rows[0])) });
      }
      const match = fallbackStore.getPublicBySlug(slug);
      if (!match) return res.status(404).json({ error: 'update_not_found' });
      return res.json({ update: match });
    } catch {
      return res.status(503).json({ error: 'updates_unavailable' });
    }
  });

  return router;
}

export function createStaffUpdatesRouter({
  pool = null,
  verifyStaff,
  fallbackStore = createInMemoryUpdatesStore(),
  auditLog = null,
} = {}) {
  const router = Router();
  const read = requireStaffRoles('admin', 'editor', 'viewer');
  const write = requireStaffRoles('admin', 'editor');
  const adminOnly = requireStaffRoles('admin');
  router.use(noStore, verifyStaff);

  async function recordAudit(client, actorId, action, targetId) {
    const event = createAuditEvent({
      requestId: randomUUID(),
      actorId,
      surface: 'admin',
      action,
      targetType: 'website_update',
      targetId: String(targetId),
      outcome: 'allowed',
    });
    if (client) {
      await client.query(
        'INSERT INTO staff_audit_event (request_id, occurred_at, event) VALUES ($1, $2, $3)',
        [event.requestId, event.occurredAt, event]
      );
    } else if (Array.isArray(auditLog)) {
      auditLog.push(event);
    }
  }

  router.get('/', read, async (_req, res) => {
    try {
      const { role } = getVerifiedStaff(res);
      if (await tableExists(pool)) {
        await ensureSampleUpdatesSeeded(pool);
        const { rows } = await pool.query(
          'SELECT * FROM website_update ORDER BY published_at DESC NULLS FIRST, updated_at DESC, update_id DESC'
        );
        return res.json({
          updates: rows.map(mapDbRow),
          canEdit: role === 'admin' || role === 'editor',
          canRemoveSamples: role === 'admin',
        });
      }
      return res.json({
        updates: fallbackStore.listAdmin(),
        canEdit: role === 'admin' || role === 'editor',
        canRemoveSamples: role === 'admin',
      });
    } catch {
      return res.status(503).json({ error: 'updates_unavailable' });
    }
  });

  router.get('/:id/versions', read, async (req, res) => {
    if (!POSITIVE_INT.test(String(req.params.id || ''))) {
      return res.status(400).json({ error: 'invalid_update_id' });
    }
    const id = Number(req.params.id);
    try {
      if (await tableExists(pool)) {
        const { rows } = await pool.query(
          `SELECT v.version_id AS "versionId", v.revision, v.action_label AS "actionLabel",
                  v.created_at AS "createdAt", v.snapshot, coalesce(u.staff_name, 'staff') AS actor
           FROM website_update_version v
           LEFT JOIN staff_user u ON u.staff_user_id = v.actor_staff_id
           WHERE v.update_id = $1 ORDER BY v.created_at DESC, v.version_id DESC LIMIT 25`,
          [id]
        );
        return res.json({ versions: rows });
      }
      const found = fallbackStore.getById(id);
      if (!found) return res.status(404).json({ error: 'update_not_found' });
      return res.json({ versions: found.versions || [] });
    } catch {
      return res.status(503).json({ error: 'updates_unavailable' });
    }
  });

  router.post('/', write, async (req, res) => {
    const validated = validateUpdateDraft(req.body);
    if (validated.error) return res.status(400).json({ error: 'invalid_update', message: validated.error });
    const draft = validated.value;
    const { staffId } = getVerifiedStaff(res);

    try {
      if (await tableExists(pool)) {
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          const { rows: [staff] } = await client.query(
            'SELECT staff_user_id FROM staff_user WHERE auth_subject = $1',
            [staffId]
          );
          const { rows: [created] } = await client.query(
            `INSERT INTO website_update (
              slug, title, excerpt, body, pillar, cover_image_url, cover_image_alt,
              cover_image_caption, cover_image_focal, cover_image_consent_status,
              status, is_sample, created_by_staff_id
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'draft',FALSE,$11) RETURNING *`,
            [
              draft.slug, draft.title, draft.excerpt, draft.body, draft.pillar,
              draft.coverImageUrl, draft.coverImageAlt, draft.coverImageCaption,
              draft.coverImageFocal, draft.coverImageConsentStatus, staff?.staff_user_id ?? null,
            ]
          );
          await client.query(
            `INSERT INTO website_update_version (update_id, revision, snapshot, action_label, actor_staff_id)
             VALUES ($1, 1, $2::jsonb, 'Created draft', $3)`,
            [created.update_id, JSON.stringify({ ...draft, status: 'draft' }), staff?.staff_user_id ?? null]
          );
          await recordAudit(client, staffId, 'website.update_created', created.update_id);
          await client.query('COMMIT');
          return res.status(201).json({ update: mapDbRow(created) });
        } catch (error) {
          await client.query('ROLLBACK');
          if (error.code === '23505') return res.status(409).json({ error: 'slug_exists', message: 'Another update already uses that slug.' });
          throw error;
        } finally {
          client.release();
        }
      }
      const created = fallbackStore.create(draft, staffId);
      if (created.conflict) return res.status(409).json({ error: 'slug_exists', message: 'Another update already uses that slug.' });
      await recordAudit(null, staffId, 'website.update_created', created.record.id);
      return res.status(201).json({ update: created.record });
    } catch {
      return res.status(503).json({ error: 'updates_unavailable' });
    }
  });

  router.put('/:id', write, async (req, res) => {
    if (!POSITIVE_INT.test(String(req.params.id || ''))) {
      return res.status(400).json({ error: 'invalid_update_id' });
    }
    const id = Number(req.params.id);
    const validated = validateUpdateDraft(req.body);
    if (validated.error) return res.status(400).json({ error: 'invalid_update', message: validated.error });
    const draft = validated.value;
    const { staffId } = getVerifiedStaff(res);

    try {
      if (await tableExists(pool)) {
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          const { rows: [existing] } = await client.query(
            'SELECT * FROM website_update WHERE update_id = $1 FOR UPDATE',
            [id]
          );
          if (!existing) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: 'update_not_found' });
          }
          if (existing.status === 'published') {
            const issue = updatePublishIssue(draft);
            if (issue) {
              await client.query('ROLLBACK');
              return res.status(400).json({ error: 'invalid_update_publication', message: issue });
            }
          }
          const { rows: [staff] } = await client.query(
            'SELECT staff_user_id FROM staff_user WHERE auth_subject = $1',
            [staffId]
          );
          const { rows: [updated] } = await client.query(
            `UPDATE website_update SET
              slug = $2, title = $3, excerpt = $4, body = $5, pillar = $6,
              cover_image_url = $7, cover_image_alt = $8, cover_image_caption = $9,
              cover_image_focal = $10, cover_image_consent_status = $11,
              revision = revision + 1, updated_at = statement_timestamp()
             WHERE update_id = $1 RETURNING *`,
            [
              id, draft.slug, draft.title, draft.excerpt, draft.body, draft.pillar,
              draft.coverImageUrl, draft.coverImageAlt, draft.coverImageCaption,
              draft.coverImageFocal, draft.coverImageConsentStatus,
            ]
          );
          await client.query(
            `INSERT INTO website_update_version (update_id, revision, snapshot, action_label, actor_staff_id)
             VALUES ($1, $2, $3::jsonb, 'Saved edit', $4)`,
            [id, updated.revision, JSON.stringify({ ...draft, status: updated.status }), staff?.staff_user_id ?? null]
          );
          await recordAudit(client, staffId, 'website.update_edited', id);
          await client.query('COMMIT');
          return res.json({ update: mapDbRow(updated) });
        } catch (error) {
          await client.query('ROLLBACK');
          if (error.code === '23505') return res.status(409).json({ error: 'slug_exists', message: 'Another update already uses that slug.' });
          throw error;
        } finally {
          client.release();
        }
      }
      const existing = fallbackStore.getById(id);
      if (!existing) return res.status(404).json({ error: 'update_not_found' });
      if (existing.status === 'published') {
        const issue = updatePublishIssue(draft);
        if (issue) return res.status(400).json({ error: 'invalid_update_publication', message: issue });
      }
      const result = fallbackStore.update(id, draft, staffId);
      if (result.conflict) return res.status(409).json({ error: 'slug_exists', message: 'Another update already uses that slug.' });
      await recordAudit(null, staffId, 'website.update_edited', id);
      return res.json({ update: result.record });
    } catch {
      return res.status(503).json({ error: 'updates_unavailable' });
    }
  });

  async function transitionStatus(req, res, targetStatus, actionName) {
    if (!POSITIVE_INT.test(String(req.params.id || ''))) {
      return res.status(400).json({ error: 'invalid_update_id' });
    }
    const id = Number(req.params.id);
    const { staffId } = getVerifiedStaff(res);

    try {
      if (await tableExists(pool)) {
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          const { rows: [existing] } = await client.query(
            'SELECT * FROM website_update WHERE update_id = $1 FOR UPDATE',
            [id]
          );
          if (!existing) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: 'update_not_found' });
          }
          const mapped = mapDbRow(existing);
          if (targetStatus === 'published') {
            const issue = updatePublishIssue(mapped);
            if (issue) {
              await client.query('ROLLBACK');
              return res.status(400).json({ error: 'invalid_update_publication', message: issue });
            }
          }
          const { rows: [staff] } = await client.query(
            'SELECT staff_user_id FROM staff_user WHERE auth_subject = $1',
            [staffId]
          );
          const { rows: [updated] } = await client.query(
            `UPDATE website_update SET
              status = $2,
              published_at = CASE WHEN $2 = 'published' THEN coalesce(published_at, statement_timestamp()) ELSE published_at END,
              revision = revision + 1,
              updated_at = statement_timestamp()
             WHERE update_id = $1 RETURNING *`,
            [id, targetStatus]
          );
          await client.query(
            `INSERT INTO website_update_version (update_id, revision, snapshot, action_label, actor_staff_id)
             VALUES ($1, $2, $3::jsonb, $4, $5)`,
            [id, updated.revision, JSON.stringify(mapDbRow(updated)), actionName, staff?.staff_user_id ?? null]
          );
          await recordAudit(client, staffId, actionName, id);
          await client.query('COMMIT');
          return res.json({ update: mapDbRow(updated) });
        } catch (error) {
          await client.query('ROLLBACK');
          throw error;
        } finally {
          client.release();
        }
      }
      const existing = fallbackStore.getById(id);
      if (!existing) return res.status(404).json({ error: 'update_not_found' });
      if (targetStatus === 'published') {
        const issue = updatePublishIssue(existing);
        if (issue) return res.status(400).json({ error: 'invalid_update_publication', message: issue });
      }
      const result = fallbackStore.setStatus(id, targetStatus, staffId);
      await recordAudit(null, staffId, actionName, id);
      return res.json({ update: result.record });
    } catch {
      return res.status(503).json({ error: 'updates_unavailable' });
    }
  }

  router.post('/:id/publish', write, (req, res) => transitionStatus(req, res, 'published', 'website.update_published'));
  router.post('/:id/unpublish', write, (req, res) => transitionStatus(req, res, 'draft', 'website.update_unpublished'));
  router.post('/:id/withdraw', write, (req, res) => transitionStatus(req, res, 'withdrawn', 'website.update_withdrawn'));

  router.post('/:id/restore-version/:versionId', write, async (req, res) => {
    if (!POSITIVE_INT.test(String(req.params.id || '')) || !POSITIVE_INT.test(String(req.params.versionId || ''))) {
      return res.status(400).json({ error: 'invalid_version_id' });
    }
    const id = Number(req.params.id);
    const versionId = Number(req.params.versionId);
    const { staffId } = getVerifiedStaff(res);

    try {
      if (await tableExists(pool)) {
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          const { rows: [ver] } = await client.query(
            'SELECT * FROM website_update_version WHERE update_id = $1 AND version_id = $2',
            [id, versionId]
          );
          if (!ver) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: 'version_not_found' });
          }
          const snap = ver.snapshot;
          const { rows: [staff] } = await client.query(
            'SELECT staff_user_id FROM staff_user WHERE auth_subject = $1',
            [staffId]
          );
          const { rows: [updated] } = await client.query(
            `UPDATE website_update SET
              title = $2, slug = $3, excerpt = $4, body = $5, pillar = $6,
              cover_image_url = $7, cover_image_alt = $8, cover_image_caption = $9,
              cover_image_focal = $10, cover_image_consent_status = $11,
              status = 'draft', revision = revision + 1, updated_at = statement_timestamp()
             WHERE update_id = $1 RETURNING *`,
            [
              id, snap.title, snap.slug, snap.excerpt || '', snap.body, snap.pillar || null,
              snap.coverImageUrl || null, snap.coverImageAlt || null, snap.coverImageCaption || null,
              snap.coverImageFocal || 'center 50%', snap.coverImageConsentStatus || 'not_required',
            ]
          );
          await client.query(
            `INSERT INTO website_update_version (update_id, revision, snapshot, action_label, actor_staff_id)
             VALUES ($1, $2, $3::jsonb, $4, $5)`,
            [id, updated.revision, JSON.stringify(mapDbRow(updated)), `Restored revision ${ver.revision}`, staff?.staff_user_id ?? null]
          );
          await recordAudit(client, staffId, 'website.update_version_restored', id);
          await client.query('COMMIT');
          return res.json({ update: mapDbRow(updated) });
        } catch (error) {
          await client.query('ROLLBACK');
          throw error;
        } finally {
          client.release();
        }
      }
      const restored = fallbackStore.restoreVersion(id, versionId, staffId);
      if (restored.notFound) return res.status(404).json({ error: 'update_not_found' });
      if (restored.versionNotFound) return res.status(404).json({ error: 'version_not_found' });
      await recordAudit(null, staffId, 'website.update_version_restored', id);
      return res.json({ update: restored.record });
    } catch {
      return res.status(503).json({ error: 'updates_unavailable' });
    }
  });

  router.post('/remove-samples', adminOnly, async (_req, res) => {
    const { staffId } = getVerifiedStaff(res);
    try {
      if (await tableExists(pool)) {
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          const result = await client.query('DELETE FROM website_update WHERE is_sample = TRUE');
          await recordAudit(client, staffId, 'website.sample_updates_removed', 'sample-updates');
          await client.query('COMMIT');
          return res.json({ removed: result.rowCount });
        } catch (error) {
          await client.query('ROLLBACK');
          throw error;
        } finally {
          client.release();
        }
      }
      const removed = fallbackStore.removeAllSamples();
      await recordAudit(null, staffId, 'website.sample_updates_removed', 'sample-updates');
      return res.json({ removed });
    } catch {
      return res.status(503).json({ error: 'updates_unavailable' });
    }
  });

  return router;
}
