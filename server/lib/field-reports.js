// GeoNames populated-place coordinates, rounded to community-level precision.
// https://www.geonames.org/SB/largest-cities-in-solomon-islands.html
const cities = [
  { key: 'auki', name: 'Auki, Malaita', latitude: -8.768, longitude: 160.698 },
  { key: 'gizo', name: 'Gizo, Western Province', latitude: -8.103, longitude: 156.842 },
  { key: 'honiara', name: 'Honiara', latitude: -9.433, longitude: 159.950 },
  { key: 'kirakira', name: 'Kirakira, Makira-Ulawa', latitude: -10.454, longitude: 161.920 },
  { key: 'munda', name: 'Munda, Western Province', latitude: -8.328, longitude: 157.267 },
  { key: 'tulagi', name: 'Tulagi, Central Province', latitude: -9.103, longitude: 160.151 },
];
const locations = new Map(cities.map((city) => [city.key, city]));
export const getReportCity = (key) => locations.get(key);
const types = ['visit', 'people served', 'business metrics', 'story'];
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function positiveId(value) {
  return Number.isInteger(value) && value > 0 && value <= 2147483647;
}

export function reportInput(body, creating) {
  if (!body || !positiveId(body.projectId) || !types.includes(body.type)
    || typeof body.activity !== 'string' || body.activity.length > 160
    || typeof body.note !== 'string' || body.note.length > 4000 || /\0/u.test(body.activity + body.note)
    || typeof body.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(body.date) || body.date.startsWith('0000')
    || !Array.isArray(body.categoryIds) || !body.categoryIds.length || body.categoryIds.length > 32
    || !body.categoryIds.every(positiveId)
    || !Array.isArray(body.metrics) || body.metrics.length > 32) return null;
  const date = new Date(body.date + 'T00:00:00Z');
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== body.date) return null;
  const location = locations.get(body.cityKey);
  if (creating ? (!location || typeof body.clientEntryId !== 'string' || !uuid.test(body.clientEntryId))
    : (!positiveId(body.revision) || (!location && body.cityKey !== null))) return null;
  const metrics = body.metrics;
  if (metrics.some((m) => !m || !positiveId(m.id) || typeof m.value !== 'number'
    || !(m.value >= 0 && m.value <= 9999999999.99)
    || Math.abs(m.value * 100 - Math.round(m.value * 100)) > 0.0002)
    || new Set(metrics.map(({ id }) => id)).size !== metrics.length) return null;
  return {
    projectId: body.projectId, type: body.type, activity: body.activity.trim() || null, note: body.note.trim(),
    date: body.date, categoryIds: [...new Set(body.categoryIds)], metrics, location,
    revision: body.revision, clientEntryId: body.clientEntryId,
  };
}

export async function reportOptions(pool) {
  const [projects, categories, metrics] = await Promise.all([
    pool.query('SELECT project_id AS id, project_name AS name, pillar_id AS "pillarId" FROM project_or_business ORDER BY project_name'),
    pool.query('SELECT pillar_id AS id, pillar_name AS name FROM pillar ORDER BY pillar_name'),
    pool.query(`SELECT m.metric_type_id AS id, m.metric_name AS name, m.metric_unit AS unit,
                  array_agg(t.entry_type ORDER BY t.entry_type) AS types
                FROM metric_type m JOIN entry_type_metric t USING (metric_type_id)
                GROUP BY m.metric_type_id ORDER BY m.metric_name`),
  ]);
  return { projects: projects.rows, categories: categories.rows, metrics: metrics.rows, cities, types };
}

export async function saveReport(pool, report, staffSubject, id, audit) {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    const result = await writeReport(db, report, staffSubject, id, audit);
    await db.query(result.error ? 'ROLLBACK' : 'COMMIT');
    return result;
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally {
    db.release();
  }
}

export async function writeReport(db, report, staffSubject, id, audit, mobileReportId = null) {
  const { rows: [valid] } = await db.query(`
    SELECT EXISTS (SELECT 1 FROM project_or_business WHERE project_id = $1)
    AND (SELECT count(*) FROM pillar WHERE pillar_id = ANY($2::int[])) = cardinality($2::int[])
    AND (SELECT count(*) FROM entry_type_metric WHERE entry_type = $3 AND metric_type_id = ANY($4::int[]))
      = cardinality($4::int[]) AS valid
  `, [report.projectId, report.categoryIds, report.type, report.metrics.map((m) => m.id)]);
  if (!valid.valid) {
    return { error: 'invalid_report_options', status: 400 };
  }
  const details = [report.projectId, report.type, report.date, report.activity, report.note,
    report.location?.key ?? null, report.location?.latitude ?? null, report.location?.longitude ?? null];
  const saved = id === undefined
    ? await db.query(`
        INSERT INTO field_entry (project_id, entry_type, entry_date, activity, note, city_key, latitude, longitude,
          recorded_by_staff_id, client_entry_uuid, recorded_at, mobile_report_id)
        SELECT $1, $2, $3, $4, $5, $6, $7, $8, staff_user_id, $9, clock_timestamp(), $11
        FROM staff_user WHERE auth_subject = $10
        ON CONFLICT (client_entry_uuid) DO NOTHING RETURNING field_entry_id AS id, revision
      `, [...details, report.clientEntryId, staffSubject, mobileReportId])
    : await db.query(`
        UPDATE field_entry SET project_id = $1, entry_type = $2, entry_date = $3, activity = $4, note = $5,
          city_key = coalesce($6, city_key), latitude = coalesce($7, latitude), longitude = coalesce($8, longitude),
          revision = revision + 1, review_status = 'pending'
        WHERE field_entry_id = $9 AND revision = $10 AND deleted_at IS NULL RETURNING field_entry_id AS id, revision
      `, [...details, id, report.revision]);
  if (!saved.rowCount) {
    return { error: id === undefined ? 'report_duplicate_or_staff_unmapped' : 'report_changed', status: 409 };
  }
  const row = saved.rows[0];
  // Replace both collections in the same transaction as the parent so no partial edit can become visible.
  await db.query('DELETE FROM field_entry_pillar WHERE field_entry_id = $1', [row.id]);
  await db.query('DELETE FROM field_entry_metric WHERE field_entry_id = $1', [row.id]);
  await db.query('INSERT INTO field_entry_pillar SELECT $1, unnest($2::int[])', [row.id, report.categoryIds]);
  await db.query('INSERT INTO field_entry_metric SELECT $1, * FROM unnest($2::int[], $3::numeric[])',
    [row.id, report.metrics.map((m) => m.id), report.metrics.map((m) => m.value)]);
  if (audit) await audit(db, row);
  return { row, status: id === undefined ? 201 : 200 };
}
