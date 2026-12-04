import { getReportCity } from './field-reports.js';
import { ORG_SHORT_NAME } from './org-brand.js';

// Keep public map pins, metrics and pillar activity behind the same review,
// consent and fictional test report checks.
const approvedFieldEntries = `
  FROM field_entry e
  JOIN field_entry_review r USING (field_entry_id, revision)
  WHERE e.deleted_at IS NULL AND e.review_status = 'approved' AND r.decision = 'approved'
    AND r.public_map_summary IS DISTINCT FROM 'Fictional test report'
    AND NOT EXISTS (
      SELECT 1 FROM entry_person_consent c WHERE c.field_entry_id = e.field_entry_id
        AND (NOT c.consent_recorded OR c.withdrawn_at IS NOT NULL
          OR (c.is_minor AND NOT c.guardian_consent_recorded))
    )
    AND NOT EXISTS (
      SELECT 1 FROM entry_photo p
      WHERE p.field_entry_id = e.field_entry_id
        AND NOT EXISTS (
          SELECT 1 FROM entry_person_consent c
          WHERE c.field_entry_id = e.field_entry_id AND c.photo_id = p.photo_id
            AND c.consent_recorded AND c.withdrawn_at IS NULL
            AND (NOT c.is_minor OR c.guardian_consent_recorded)
        )
    )
    AND (e.entry_type <> 'story' OR EXISTS (
      SELECT 1 FROM entry_person_consent c
      WHERE c.field_entry_id = e.field_entry_id AND c.photo_id IS NULL
        AND c.consent_recorded AND c.withdrawn_at IS NULL
        AND (NOT c.is_minor OR c.guardian_consent_recorded)
    ))
`;

export async function readApprovedVisitMetric(pool) {
  const { rows: [visits] } = await pool.query(`
    SELECT count(*)::integer AS value, max(e.entry_date)::text AS "asOf"
    ${approvedFieldEntries} AND e.entry_type = 'visit'
  `);
  // Public headline measures are deliberately allowlisted. Revenue and employee
  // counts need separate client approval before they can be published.
  const headlineMeasures = new Map([
    ['People Served', { key: 'people-served', title: 'People served' }],
    ['Hours Logged', { key: 'hours-logged', title: 'Hours logged', suffix: ' hours' }],
  ]);
  const { rows } = await pool.query(`
    WITH approved AS (
      SELECT e.field_entry_id, e.entry_date ${approvedFieldEntries}
    )
    SELECT mt.metric_name AS name, sum(fem.metric_value)::text AS value,
      max(a.entry_date)::text AS "asOf"
    FROM approved a
    JOIN field_entry_metric fem USING (field_entry_id)
    JOIN metric_type mt USING (metric_type_id)
    WHERE mt.metric_name = ANY($1::text[])
    GROUP BY mt.metric_name
  `, [[...headlineMeasures.keys()]]);
  const metrics = visits.value
    ? [{ key: 'field-visits', title: 'Verified field visits', value: visits.value }]
    : [];
  let asOf = visits.value ? visits.asOf : null;
  const totals = new Map();
  for (const row of rows) {
    const definition = headlineMeasures.get(row.name);
    const value = Number(row.value);
    if (!definition || !Number.isFinite(value) || Math.abs(value) > Number.MAX_SAFE_INTEGER) {
      throw new Error('Invalid public impact metric total');
    }
    totals.set(row.name, value);
    if (!asOf || row.asOf > asOf) asOf = row.asOf;
  }
  for (const [name, definition] of headlineMeasures) {
    if (totals.has(name)) metrics.push({ ...definition, value: totals.get(name) });
  }
  return metrics.length ? {
    status: 'published', asOf, source: `Reviewed ${ORG_SHORT_NAME} field reports`, metrics,
  } : { status: 'awaiting_approved_reports', asOf: null, metrics: [] };
}

const activityLabels = new Map([
  ['visit', 'Project visit'],
  ['people served', 'Community outreach'],
  ['business metrics', 'Local business activity'],
  ['story', 'Community update'],
]);

const activity = (row) => ({
  summary: row.public_map_summary || activityLabels.get(row.entry_type) || 'Field activity',
  date: row.date,
  project: row.project_name || '',
  pillars: Array.isArray(row.pillars) ? row.pillars : [],
});

export async function readApprovedFieldMap(pool) {
  const { rows } = await pool.query(`
    SELECT e.field_entry_id, e.city_key, e.entry_type, e.entry_date::text AS date,
      r.public_map_summary,
      (SELECT project_name FROM project_or_business WHERE project_id = e.project_id) AS project_name,
      ARRAY(
        SELECT p.pillar_name FROM pillar p
        WHERE p.pillar_id = ANY(coalesce(
          (SELECT array_agg(fep.pillar_id) FROM field_entry_pillar fep WHERE fep.field_entry_id = e.field_entry_id),
          ARRAY[(SELECT pillar_id FROM project_or_business WHERE project_id = e.project_id)]
        ))
        ORDER BY p.pillar_name
      ) AS pillars,
      (
        SELECT photo.photo_id
        FROM entry_photo photo
        WHERE photo.field_entry_id = e.field_entry_id AND photo.inline_jpeg IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM entry_person_consent consent
            WHERE consent.field_entry_id = e.field_entry_id AND consent.photo_id = photo.photo_id
              AND consent.consent_recorded AND consent.withdrawn_at IS NULL
              AND (NOT consent.is_minor OR consent.guardian_consent_recorded)
          )
          AND EXISTS (
            SELECT 1 FROM entry_person_consent consent
            WHERE consent.field_entry_id = e.field_entry_id AND consent.photo_id IS NULL
              AND consent.consent_recorded AND consent.withdrawn_at IS NULL
              AND (NOT consent.is_minor OR consent.guardian_consent_recorded)
          )
        ORDER BY photo.photo_id
        LIMIT 1
      ) AS photo_id
    ${approvedFieldEntries}
      AND e.city_key IS NOT NULL
    ORDER BY e.entry_date DESC, e.field_entry_id DESC
  `);
  const groups = new Map();
  let asOf = null;
  for (const row of rows) {
    const city = getReportCity(row.city_key);
    if (!city) continue;
    if (!asOf) asOf = row.date;
    if (!groups.has(city.key)) {
      groups.set(city.key, {
        id: city.key, title: city.name, latitude: city.latitude, longitude: city.longitude,
        status: 'approved', visibility: 'public', consentGranted: true, locationPrecision: 'community',
        reportCount: 0, pillars: [], activities: [],
      });
    }
    const group = groups.get(city.key);
    group.activities.push(activity(row));
    group.reportCount += 1;
    group.pillars = [...new Set([...group.pillars, ...(row.pillars || [])])].sort();
    if (!group.photoUrl && row.photo_id) {
      group.photoUrl = `/media/public/field-reports/${row.field_entry_id}/photos/${row.photo_id}.jpg`;
      group.photoConsentGranted = true;
    }
  }
  return {
    status: groups.size ? 'published' : 'awaiting_approved_reports',
    asOf,
    entries: [...groups.values()].sort((a, b) => a.title.localeCompare(b.title)),
  };
}

export async function readApprovedFieldPhoto(pool, fieldEntryId, photoId) {
  const { rows } = await pool.query(`
    SELECT photo.inline_jpeg
    FROM entry_photo photo
    JOIN field_entry e USING (field_entry_id)
    JOIN field_entry_review review USING (field_entry_id, revision)
    WHERE e.field_entry_id = $1 AND photo.photo_id = $2
      AND e.deleted_at IS NULL AND e.review_status = 'approved' AND review.decision = 'approved'
      AND review.public_map_summary IS DISTINCT FROM 'Fictional test report'
      AND photo.inline_jpeg IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM entry_person_consent consent
        WHERE consent.field_entry_id = e.field_entry_id AND consent.photo_id = photo.photo_id
          AND consent.consent_recorded AND consent.withdrawn_at IS NULL
          AND (NOT consent.is_minor OR consent.guardian_consent_recorded)
      )
      AND EXISTS (
        SELECT 1 FROM entry_person_consent consent
        WHERE consent.field_entry_id = e.field_entry_id AND consent.photo_id IS NULL
          AND consent.consent_recorded AND consent.withdrawn_at IS NULL
          AND (NOT consent.is_minor OR consent.guardian_consent_recorded)
      )
      AND NOT EXISTS (
        SELECT 1 FROM entry_person_consent consent
        WHERE consent.field_entry_id = e.field_entry_id
          AND (consent.photo_id = photo.photo_id OR consent.photo_id IS NULL)
          AND (NOT consent.consent_recorded OR consent.withdrawn_at IS NOT NULL
            OR (consent.is_minor AND NOT consent.guardian_consent_recorded))
      )
  `, [fieldEntryId, photoId]);
  return rows[0]?.inline_jpeg ?? null;
}

const pillarKeys = new Map([['Education', 'education'], ['Basic Human Needs', 'water-shelter'], ['Job Creation', 'jobs']]);

export async function readApprovedPillarResults(pool) {
  const { rows } = await pool.query(`
    WITH approved AS (
      SELECT e.field_entry_id, e.entry_type, e.entry_date::text AS date, r.public_map_summary,
        coalesce((SELECT array_agg(pillar_id) FROM field_entry_pillar WHERE field_entry_id = e.field_entry_id),
          ARRAY[(SELECT pillar_id FROM project_or_business WHERE project_id = e.project_id)]) AS categories
      ${approvedFieldEntries}
    ), ranked AS (
      SELECT a.*, p.pillar_name,
        row_number() OVER (PARTITION BY p.pillar_id ORDER BY a.date DESC, a.field_entry_id DESC) AS position
      FROM approved a JOIN pillar p ON p.pillar_id = ANY(a.categories)
      WHERE p.pillar_name = ANY($1::text[])
    )
    SELECT pillar_name, entry_type, date, public_map_summary FROM ranked
    WHERE position <= 5 ORDER BY pillar_name, position
  `, [[...pillarKeys.keys()]]);
  const pillars = {};
  for (const row of rows) (pillars[pillarKeys.get(row.pillar_name)] ??= []).push(activity(row));
  return { pillars };
}
