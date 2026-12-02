import { getReportCity } from './field-reports.js';

// Keep map pins and public metrics behind the same review and consent checks.
const approvedFieldEntries = `
  FROM field_entry e
  JOIN field_entry_review r USING (field_entry_id, revision)
  WHERE e.deleted_at IS NULL AND e.review_status = 'approved' AND r.decision = 'approved'
    AND NOT EXISTS (
      SELECT 1 FROM entry_person_consent c WHERE c.field_entry_id = e.field_entry_id
        AND (NOT c.consent_recorded OR c.withdrawn_at IS NOT NULL)
    )
    AND NOT EXISTS (
      SELECT 1 FROM entry_photo p
      WHERE p.field_entry_id = e.field_entry_id
        AND NOT EXISTS (
          SELECT 1 FROM entry_person_consent c
          WHERE c.field_entry_id = e.field_entry_id AND c.photo_id = p.photo_id
            AND c.consent_recorded AND c.withdrawn_at IS NULL
        )
    )
`;

export async function readApprovedVisitMetric(pool) {
  const { rows: [metric] } = await pool.query(`
    SELECT count(*)::integer AS value, max(e.entry_date)::text AS "asOf"
    ${approvedFieldEntries} AND e.entry_type = 'visit'
  `);
  return metric.value ? {
    status: 'published', asOf: metric.asOf, source: 'Reviewed SRCA field reports',
    metrics: [{ key: 'field-visits', title: 'Verified field visits', value: metric.value }],
  } : { status: 'awaiting_approved_reports', asOf: null, metrics: [] };
}

const activityLabels = new Map([
  ['visit', 'Project visit'],
  ['people served', 'Community outreach'],
  ['business metrics', 'Local business activity'],
  ['story', 'Community update'],
]);

export async function readApprovedFieldMap(pool) {
  const { rows } = await pool.query(`
    SELECT e.city_key, e.entry_type, e.entry_date::text AS date, r.public_map_summary
    ${approvedFieldEntries}
      AND e.city_key IS NOT NULL
      AND (e.entry_type <> 'story' OR EXISTS (
        SELECT 1 FROM entry_person_consent c
        WHERE c.field_entry_id = e.field_entry_id AND c.photo_id IS NULL
          AND c.consent_recorded AND c.withdrawn_at IS NULL
      ))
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
        activities: [],
      });
    }
    groups.get(city.key).activities.push({
      summary: row.public_map_summary || activityLabels.get(row.entry_type) || 'Field activity',
      date: row.date,
    });
  }
  return {
    status: groups.size ? 'published' : 'awaiting_approved_reports',
    asOf,
    entries: [...groups.values()].sort((a, b) => a.title.localeCompare(b.title)),
  };
}
