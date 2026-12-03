import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { createAuditEvent } from '../lib/audit-event.js';
import { getVerifiedStaff, requireStaffRoles } from '../lib/staff-access.js';
import {
  SEEDED_BUSINESSES,
  projectPublicBusiness,
} from '../lib/public-catalog-seed.js';
import {
  createInMemoryBusinessesStore,
  validateBusinessInput,
} from '../lib/admin-catalog-stores.js';

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const POSITIVE_INT = /^[1-9]\d{0,9}$/;

function mapDatabaseRow(row) {
  return {
    id: row.business_id,
    slug: row.slug,
    name: row.name,
    status: row.status_code,
    pillar: row.pillar_name,
    summary: row.summary,
    locationDescription: row.location_description,
    startDate: row.start_date ? String(row.start_date).slice(0, 10) : null,
    employeesCount: row.employees_count === null || row.employees_count === undefined ? null : Number(row.employees_count),
    employeesAsOf: row.employees_as_of ? String(row.employees_as_of).slice(0, 10) : null,
    howItWorks: row.how_it_works,
    selfSustainingProgress: row.self_sustaining_progress || null,
    monthlyRevenueSbd: row.monthly_revenue_sbd,
    monthlyCostsSbd: row.monthly_costs_sbd,
    financialsAsOf: row.financials_as_of ? String(row.financials_as_of).slice(0, 10) : null,
    financialsSource: row.financials_source || null,
    photos: Array.isArray(row.photos) ? row.photos : [],
    updates: Array.isArray(row.updates) ? row.updates : [],
    pendingClientConfirmation: Boolean(row.pending_client_confirmation),
    approved: row.approved === true,
    publishedAt: row.published_at ? new Date(row.published_at).toISOString() : null,
    displayOrder: row.display_order == null ? 100 : Number(row.display_order),
    archivedAt: row.archived_at ? new Date(row.archived_at).toISOString() : null,
    revision: Number(row.revision || 1),
  };
}

const BUSINESS_SELECT_BASE = `
  SELECT
    b.business_id,
    b.slug,
    b.name,
    b.status_code,
    p.pillar_name,
    b.summary,
    b.location_description,
    b.start_date,
    b.employees_count,
    b.employees_as_of,
    b.how_it_works,
    to_jsonb(b)->>'self_sustaining_progress' AS self_sustaining_progress,
    (to_jsonb(b)->>'display_order')::int AS display_order,
    (to_jsonb(b)->>'archived_at')::timestamptz AS archived_at,
    coalesce((to_jsonb(b)->>'revision')::int, 1) AS revision,
    b.monthly_revenue_sbd,
    b.monthly_costs_sbd,
    b.financials_as_of,
    b.financials_source,
    b.pending_client_confirmation,
    b.approved,
    b.published_at,
    COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'url', ph.photo_url,
        'alt', ph.alt_text,
        'caption', ph.caption,
        'consentId', ph.consent_id,
        'isMinor', ph.is_minor,
        'guardianConsentRecorded', ph.guardian_consent_recorded,
        'approved', ph.approved,
        'withdrawnAt', ph.withdrawn_at
      ) ORDER BY ph.display_order, ph.business_photo_id)
      FROM business_photo ph
      WHERE ph.business_id = b.business_id
        AND ph.approved = TRUE
        AND ph.withdrawn_at IS NULL
        AND (ph.is_minor = FALSE OR ph.guardian_consent_recorded = TRUE)
    ), '[]'::jsonb) AS photos,
    COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'date', to_char(u.update_date, 'YYYY-MM-DD'),
        'summary', u.summary,
        'approved', u.approved,
        'publishedAt', u.published_at
      ) ORDER BY u.update_date DESC, u.business_update_id DESC)
      FROM business_update u
      WHERE u.business_id = b.business_id
        AND u.approved = TRUE
        AND u.published_at IS NOT NULL
    ), '[]'::jsonb) AS updates
  FROM business b
  JOIN pillar p ON p.pillar_id = b.pillar_id
`;

const PUBLIC_BUSINESS_WHERE = `WHERE b.approved = TRUE AND b.published_at IS NOT NULL AND (to_jsonb(b)->>'archived_at') IS NULL`;

export function createPublicBusinessesRouter({
  pool = null,
  fallbackBusinesses = SEEDED_BUSINESSES,
  fallbackStore = null,
} = {}) {
  const router = Router();
  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  async function loadAll() {
    if (!pool) {
      const list = fallbackStore ? fallbackStore.listPublic() : fallbackBusinesses;
      return {
        source: 'seeded_pilot_catalog',
        businesses: list.map(projectPublicBusiness).filter(Boolean),
      };
    }
    const { rows } = await pool.query(
      `${BUSINESS_SELECT_BASE} ${PUBLIC_BUSINESS_WHERE} ORDER BY coalesce((to_jsonb(b)->>'display_order')::int, 100) ASC, b.published_at ASC, b.business_id ASC`
    );
    return {
      source: 'approved_database',
      businesses: rows.map(mapDatabaseRow).map(projectPublicBusiness).filter(Boolean),
    };
  }

  router.get('/', async (_req, res) => {
    try {
      const result = await loadAll();
      res.json({
        status: result.businesses.length > 0 ? 'published' : 'empty',
        source: result.source,
        businesses: result.businesses,
      });
    } catch {
      res.status(503).json({ error: 'businesses_unavailable' });
    }
  });

  router.get('/:slug', async (req, res) => {
    const slug = String(req.params.slug || '').trim().toLowerCase();
    if (!SLUG_PATTERN.test(slug)) {
      return res.status(404).json({ error: 'business_not_found' });
    }
    try {
      if (!pool) {
        const raw = fallbackStore
          ? fallbackStore.getPublicBySlug(slug)
          : fallbackBusinesses.find((item) => item && item.slug === slug);
        const match = raw ? projectPublicBusiness(raw) : null;
        if (!match) return res.status(404).json({ error: 'business_not_found' });
        return res.json({ source: 'seeded_pilot_catalog', business: match });
      }
      const { rows } = await pool.query(
        `${BUSINESS_SELECT_BASE} ${PUBLIC_BUSINESS_WHERE} AND b.slug = $1 LIMIT 1`,
        [slug]
      );
      const projected = rows.length ? projectPublicBusiness(mapDatabaseRow(rows[0])) : null;
      if (!projected) return res.status(404).json({ error: 'business_not_found' });
      return res.json({ source: 'approved_database', business: projected });
    } catch {
      return res.status(503).json({ error: 'businesses_unavailable' });
    }
  });

  return router;
}

export function createStaffBusinessesRouter({
  pool = null,
  verifyStaff,
  fallbackStore = createInMemoryBusinessesStore(),
  auditLog = null,
} = {}) {
  const router = Router();
  const read = requireStaffRoles('admin', 'editor', 'viewer');
  const write = requireStaffRoles('admin', 'editor');
  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  }, verifyStaff);

  async function recordAudit(client, actorId, action, targetId) {
    const event = createAuditEvent({
      requestId: randomUUID(),
      actorId,
      surface: 'admin',
      action,
      targetType: 'business',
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

  async function resolvePillarId(client, pillarName) {
    const normalized = pillarName === 'Clean water & shelter' ? 'Basic Human Needs' : pillarName;
    const { rows } = await client.query(
      'SELECT pillar_id FROM pillar WHERE pillar_name = $1 OR pillar_name = $2 LIMIT 1',
      [pillarName, normalized]
    );
    if (rows.length) return rows[0].pillar_id;
    const fallback = await client.query('SELECT pillar_id FROM pillar ORDER BY pillar_id ASC LIMIT 1');
    return fallback.rows[0]?.pillar_id ?? 1;
  }

  router.get('/', read, async (_req, res) => {
    try {
      const { role } = getVerifiedStaff(res);
      if (!pool) {
        return res.json({
          businesses: fallbackStore.listAdmin(),
          canEdit: role === 'admin' || role === 'editor',
        });
      }
      const { rows } = await pool.query(
        `${BUSINESS_SELECT_BASE} ORDER BY (to_jsonb(b)->>'archived_at') NULLS FIRST, coalesce((to_jsonb(b)->>'display_order')::int, 100) ASC, b.business_id ASC`
      );
      return res.json({
        businesses: rows.map(mapDatabaseRow),
        canEdit: role === 'admin' || role === 'editor',
      });
    } catch {
      return res.status(503).json({ error: 'businesses_unavailable' });
    }
  });

  router.post('/', write, async (req, res) => {
    const validated = validateBusinessInput(req.body);
    if (validated.error) return res.status(400).json({ error: 'invalid_business', message: validated.error });
    const draft = validated.value;
    const { staffId } = getVerifiedStaff(res);

    try {
      if (!pool) {
        const created = fallbackStore.create(draft, staffId);
        if (created.conflict) return res.status(409).json({ error: 'slug_exists', message: 'Another business already uses that slug.' });
        await recordAudit(null, staffId, 'business.created', created.record.id);
        return res.status(201).json({ business: created.record });
      }
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const pillarId = await resolvePillarId(client, draft.pillar);
        const { rows: [staff] } = await client.query('SELECT staff_user_id FROM staff_user WHERE auth_subject = $1', [staffId]);
        const { rows: [inserted] } = await client.query(
          `INSERT INTO business (
            slug, name, pillar_id, status_code, summary, location_description,
            start_date, employees_count, employees_as_of, how_it_works,
            self_sustaining_progress, pending_client_confirmation, approved, published_at,
            created_by_staff_id
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,FALSE,FALSE,NULL,$12) RETURNING business_id`,
          [
            draft.slug, draft.name, pillarId, draft.status, draft.summary, draft.locationDescription,
            draft.startDate, draft.employeesCount, draft.employeesAsOf, draft.howItWorks,
            draft.selfSustainingProgress, staff?.staff_user_id ?? null,
          ]
        );
        await client.query(
          `INSERT INTO business_version (business_id, revision, snapshot, action_label, actor_staff_id)
           VALUES ($1, 1, $2::jsonb, 'Created business profile', $3)`,
          [inserted.business_id, JSON.stringify(draft), staff?.staff_user_id ?? null]
        ).catch(() => {});
        await recordAudit(client, staffId, 'business.created', inserted.business_id);
        await client.query('COMMIT');
        const { rows } = await pool.query(`${BUSINESS_SELECT_BASE} WHERE b.business_id = $1`, [inserted.business_id]);
        return res.status(201).json({ business: mapDatabaseRow(rows[0]) });
      } catch (error) {
        await client.query('ROLLBACK');
        if (error.code === '23505') return res.status(409).json({ error: 'slug_exists', message: 'Another business already uses that slug.' });
        throw error;
      } finally {
        client.release();
      }
    } catch {
      return res.status(503).json({ error: 'businesses_unavailable' });
    }
  });

  router.put('/:id', write, async (req, res) => {
    if (!POSITIVE_INT.test(String(req.params.id || ''))) return res.status(400).json({ error: 'invalid_business_id' });
    const id = Number(req.params.id);
    const validated = validateBusinessInput(req.body);
    if (validated.error) return res.status(400).json({ error: 'invalid_business', message: validated.error });
    const draft = validated.value;
    const { staffId } = getVerifiedStaff(res);

    try {
      if (!pool) {
        const result = fallbackStore.update(id, draft, staffId);
        if (result.notFound) return res.status(404).json({ error: 'business_not_found' });
        if (result.conflict) return res.status(409).json({ error: 'slug_exists', message: 'Another business already uses that slug.' });
        await recordAudit(null, staffId, 'business.edited', id);
        return res.json({ business: result.record });
      }
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const pillarId = await resolvePillarId(client, draft.pillar);
        const { rows: [staff] } = await client.query('SELECT staff_user_id FROM staff_user WHERE auth_subject = $1', [staffId]);
        const { rowCount } = await client.query(
          `UPDATE business SET
            slug = $2, name = $3, pillar_id = $4, status_code = $5, summary = $6,
            location_description = $7, start_date = $8, employees_count = $9,
            employees_as_of = $10, how_it_works = $11, self_sustaining_progress = $12,
            revision = revision + 1, updated_at = now()
           WHERE business_id = $1`,
          [
            id, draft.slug, draft.name, pillarId, draft.status, draft.summary,
            draft.locationDescription, draft.startDate, draft.employeesCount,
            draft.employeesAsOf, draft.howItWorks, draft.selfSustainingProgress,
          ]
        );
        if (!rowCount) {
          await client.query('ROLLBACK');
          return res.status(404).json({ error: 'business_not_found' });
        }
        await recordAudit(client, staffId, 'business.edited', id);
        await client.query('COMMIT');
        const { rows } = await pool.query(`${BUSINESS_SELECT_BASE} WHERE b.business_id = $1`, [id]);
        return res.json({ business: mapDatabaseRow(rows[0]) });
      } catch (error) {
        await client.query('ROLLBACK');
        if (error.code === '23505') return res.status(409).json({ error: 'slug_exists', message: 'Another business already uses that slug.' });
        throw error;
      } finally {
        client.release();
      }
    } catch {
      return res.status(503).json({ error: 'businesses_unavailable' });
    }
  });

  router.post('/:id/reorder', write, async (req, res) => {
    if (!POSITIVE_INT.test(String(req.params.id || ''))) return res.status(400).json({ error: 'invalid_business_id' });
    const direction = req.body?.direction === 'up' ? 'up' : req.body?.direction === 'down' ? 'down' : null;
    if (!direction) return res.status(400).json({ error: 'invalid_direction' });
    const id = Number(req.params.id);
    const { staffId } = getVerifiedStaff(res);

    try {
      if (!pool) {
        const result = fallbackStore.reorder(id, direction);
        if (result.notFound) return res.status(404).json({ error: 'business_not_found' });
        await recordAudit(null, staffId, 'business.reordered', id);
        return res.json({ businesses: fallbackStore.listAdmin() });
      }
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const { rows } = await client.query(
          'SELECT business_id, display_order FROM business WHERE archived_at IS NULL ORDER BY display_order ASC, business_id ASC FOR UPDATE'
        );
        const index = rows.findIndex((r) => r.business_id === id);
        if (index === -1) {
          await client.query('ROLLBACK');
          return res.status(404).json({ error: 'business_not_found' });
        }
        const swap = direction === 'up' ? index - 1 : index + 1;
        if (swap >= 0 && swap < rows.length) {
          await client.query('UPDATE business SET display_order = $2 WHERE business_id = $1', [rows[index].business_id, (swap + 1) * 10]);
          await client.query('UPDATE business SET display_order = $2 WHERE business_id = $1', [rows[swap].business_id, (index + 1) * 10]);
        }
        await recordAudit(client, staffId, 'business.reordered', id);
        await client.query('COMMIT');
        const updated = await pool.query(
          `${BUSINESS_SELECT_BASE} ORDER BY (to_jsonb(b)->>'archived_at') NULLS FIRST, coalesce((to_jsonb(b)->>'display_order')::int, 100) ASC, b.business_id ASC`
        );
        return res.json({ businesses: updated.rows.map(mapDatabaseRow) });
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    } catch {
      return res.status(503).json({ error: 'businesses_unavailable' });
    }
  });

  async function togglePublish(req, res, shouldPublish) {
    if (!POSITIVE_INT.test(String(req.params.id || ''))) return res.status(400).json({ error: 'invalid_business_id' });
    const id = Number(req.params.id);
    const { staffId } = getVerifiedStaff(res);
    const action = shouldPublish ? 'business.published' : 'business.unpublished';
    try {
      if (!pool) {
        const result = fallbackStore.setPublished(id, shouldPublish, staffId);
        if (result.notFound) return res.status(404).json({ error: 'business_not_found' });
        await recordAudit(null, staffId, action, id);
        return res.json({ business: result.record });
      }
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const { rows: [staff] } = await client.query('SELECT staff_user_id FROM staff_user WHERE auth_subject = $1', [staffId]);
        const { rowCount } = await client.query(
          `UPDATE business SET
            approved = $2,
            published_at = CASE WHEN $2 THEN coalesce(published_at, now()) ELSE NULL END,
            approved_by_staff_id = CASE WHEN $2 THEN $3 ELSE approved_by_staff_id END,
            updated_at = now()
           WHERE business_id = $1 AND archived_at IS NULL`,
          [id, shouldPublish, staff?.staff_user_id ?? null]
        );
        if (!rowCount) {
          await client.query('ROLLBACK');
          return res.status(404).json({ error: 'business_not_found' });
        }
        await recordAudit(client, staffId, action, id);
        await client.query('COMMIT');
        const { rows } = await pool.query(`${BUSINESS_SELECT_BASE} WHERE b.business_id = $1`, [id]);
        return res.json({ business: mapDatabaseRow(rows[0]) });
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    } catch {
      return res.status(503).json({ error: 'businesses_unavailable' });
    }
  }

  async function toggleArchive(req, res, archived) {
    if (!POSITIVE_INT.test(String(req.params.id || ''))) return res.status(400).json({ error: 'invalid_business_id' });
    const id = Number(req.params.id);
    const { staffId } = getVerifiedStaff(res);
    const action = archived ? 'business.archived' : 'business.restored';
    try {
      if (!pool) {
        const result = fallbackStore.setArchived(id, archived, staffId);
        if (result.notFound) return res.status(404).json({ error: 'business_not_found' });
        await recordAudit(null, staffId, action, id);
        return res.json({ business: result.record });
      }
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const { rowCount } = await client.query(
          `UPDATE business SET
            archived_at = CASE WHEN $2 THEN now() ELSE NULL END,
            approved = CASE WHEN $2 THEN FALSE ELSE approved END,
            published_at = CASE WHEN $2 THEN NULL ELSE published_at END,
            updated_at = now()
           WHERE business_id = $1`,
          [id, archived]
        );
        if (!rowCount) {
          await client.query('ROLLBACK');
          return res.status(404).json({ error: 'business_not_found' });
        }
        await recordAudit(client, staffId, action, id);
        await client.query('COMMIT');
        const { rows } = await pool.query(`${BUSINESS_SELECT_BASE} WHERE b.business_id = $1`, [id]);
        return res.json({ business: mapDatabaseRow(rows[0]) });
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    } catch {
      return res.status(503).json({ error: 'businesses_unavailable' });
    }
  }

  router.post('/:id/publish', write, (req, res) => togglePublish(req, res, true));
  router.post('/:id/unpublish', write, (req, res) => togglePublish(req, res, false));
  router.post('/:id/archive', write, (req, res) => toggleArchive(req, res, true));
  router.post('/:id/restore', write, (req, res) => toggleArchive(req, res, false));

  return router;
}
