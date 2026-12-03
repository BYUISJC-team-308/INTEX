import { Router } from 'express';
import {
  SEEDED_BUSINESSES,
  projectPublicBusiness,
} from '../lib/public-catalog-seed.js';

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function mapDatabaseRow(row) {
  return {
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
    monthlyRevenueSbd: row.monthly_revenue_sbd,
    monthlyCostsSbd: row.monthly_costs_sbd,
    financialsAsOf: row.financials_as_of ? String(row.financials_as_of).slice(0, 10) : null,
    financialsSource: row.financials_source || null,
    photos: Array.isArray(row.photos) ? row.photos : [],
    updates: Array.isArray(row.updates) ? row.updates : [],
    pendingClientConfirmation: Boolean(row.pending_client_confirmation),
    approved: row.approved === true,
    publishedAt: row.published_at ? new Date(row.published_at).toISOString() : null,
  };
}

const PUBLIC_BUSINESS_SELECT = `
  SELECT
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
  WHERE b.approved = TRUE AND b.published_at IS NOT NULL
`;

export function createPublicBusinessesRouter({ pool = null, fallbackBusinesses = SEEDED_BUSINESSES } = {}) {
  const router = Router();
  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  async function loadAll() {
    if (!pool) {
      return {
        source: 'seeded_pilot_catalog',
        businesses: fallbackBusinesses.map(projectPublicBusiness).filter(Boolean),
      };
    }
    const { rows } = await pool.query(`${PUBLIC_BUSINESS_SELECT} ORDER BY b.published_at ASC, b.business_id ASC`);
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
        const match = fallbackBusinesses
          .map(projectPublicBusiness)
          .find((item) => item && item.slug === slug);
        if (!match) return res.status(404).json({ error: 'business_not_found' });
        return res.json({ source: 'seeded_pilot_catalog', business: match });
      }
      const { rows } = await pool.query(`${PUBLIC_BUSINESS_SELECT} AND b.slug = $1 LIMIT 1`, [slug]);
      const projected = rows.length ? projectPublicBusiness(mapDatabaseRow(rows[0])) : null;
      if (!projected) return res.status(404).json({ error: 'business_not_found' });
      return res.json({ source: 'approved_database', business: projected });
    } catch {
      return res.status(503).json({ error: 'businesses_unavailable' });
    }
  });

  return router;
}
