import { Router } from 'express';
import { getVerifiedStaff, requireStaffRoles } from '../lib/staff-access.js';
import { positiveId, reportInput, reportOptions, saveReport } from '../lib/field-reports.js';

export function createFieldReviewRouter(pool, verifyStaff) {
  const router = Router();
  const readReports = requireStaffRoles('admin', 'editor', 'viewer');
  const addReports = requireStaffRoles('admin', 'editor');
  const manageReports = requireStaffRoles('admin');

  router.use(verifyStaff);
  router.get('/reports', readReports, async (_req, res) => {
    const counts = await pool.query(
      "SELECT count(*)::integer AS pending FROM field_entry WHERE review_status = 'pending' AND deleted_at IS NULL",
    );
    const reports = await pool.query(`
      SELECT e.field_entry_id AS id, p.project_name AS project, e.project_id AS "projectId",
             e.entry_date::text AS date, e.entry_type AS type, e.note,
             e.review_status AS status, e.activity, e.city_key AS "cityKey", e.revision,
             e.latitude, e.longitude, s.staff_name AS recorder,
             coalesce((SELECT array_agg(pillar_id ORDER BY pillar_id) FROM field_entry_pillar
                       WHERE field_entry_id = e.field_entry_id), ARRAY[p.pillar_id]) AS "categoryIds",
             coalesce((SELECT jsonb_agg(jsonb_build_object('id', metric_type_id, 'value', metric_value))
                       FROM field_entry_metric WHERE field_entry_id = e.field_entry_id), '[]') AS metrics,
             ARRAY(SELECT photo_id FROM entry_photo WHERE field_entry_id = e.field_entry_id ORDER BY photo_id) AS photos,
             coalesce((SELECT jsonb_agg(jsonb_build_object('id', consent_id, 'photoId', photo_id,
                'person', person_name, 'minor', is_minor, 'guardian', guardian_name,
                'guardianConsent', guardian_consent_recorded, 'given', consent_recorded,
                'consentedAt', consented_at, 'withdrawnAt', withdrawn_at))
                FROM entry_person_consent WHERE field_entry_id = e.field_entry_id), '[]') AS consents
      FROM field_entry e
      JOIN project_or_business p USING (project_id)
      JOIN staff_user s ON s.staff_user_id = e.recorded_by_staff_id
      WHERE e.deleted_at IS NULL
      ORDER BY (e.review_status = 'pending') DESC, e.recorded_at DESC, e.field_entry_id DESC
      LIMIT 50
    `);
    const { role } = getVerifiedStaff(res);
    res.json({
      pending: counts.rows[0].pending,
      reports: reports.rows,
      canReview: role === 'admin',
      canAdd: role === 'admin' || role === 'editor',
    });
  });

  router.get('/reports/options', readReports, async (_req, res) => res.json(await reportOptions(pool)));

  async function writeReport(req, res, id) {
    const report = reportInput(req.body, id === undefined);
    if (!report) return res.status(400).json({ error: 'invalid_report' });
    const result = await saveReport(pool, report, getVerifiedStaff(res).staffId, id);
    return res.status(result.status).json(result.error ? { error: result.error } : result.row);
  }
  router.post('/reports', addReports, (req, res) => writeReport(req, res));
  router.patch('/reports/:id', manageReports, (req, res) => {
    const id = Number(req.params.id);
    if (!positiveId(id)) return res.status(400).json({ error: 'invalid_report' });
    return writeReport(req, res, id);
  });
  router.delete('/reports/:id', manageReports, async (req, res) => {
    const id = Number(req.params.id);
    if (!positiveId(id) || !positiveId(req.body?.revision)) return res.status(400).json({ error: 'invalid_report' });
    const { rowCount } = await pool.query(`
      UPDATE field_entry SET deleted_at = clock_timestamp(), deleted_by_subject = $3, revision = revision + 1
      WHERE field_entry_id = $1 AND revision = $2 AND deleted_at IS NULL
    `, [id, req.body.revision, getVerifiedStaff(res).staffId]);
    if (!rowCount) return res.status(409).json({ error: 'report_changed' });
    return res.status(204).end();
  });

  router.post('/reports/:id/review', manageReports, async (req, res) => {
    const id = Number(req.params.id);
    const decision = req.body?.decision;
    if (!/^[1-9][0-9]*$/.test(req.params.id) || id > 2147483647
      || !['approved', 'rejected'].includes(decision) || !positiveId(req.body?.revision)) {
      return res.status(400).json({ error: 'invalid_review' });
    }
    const { staffId } = getVerifiedStaff(res);
    // The pending-only update and reviewer record succeed together. A second reviewer cannot overwrite the first.
    const result = await pool.query(`
      WITH changed AS (
        UPDATE field_entry SET review_status = $2
        WHERE field_entry_id = $1 AND review_status = 'pending' AND revision = $4 AND deleted_at IS NULL
        RETURNING field_entry_id, revision
      )
      INSERT INTO field_entry_review (field_entry_id, reviewer_subject, decision, revision)
      SELECT field_entry_id, $3, $2, revision FROM changed
      RETURNING field_entry_id AS id, decision AS status
    `, [id, decision, staffId, req.body.revision]);
    if (!result.rowCount) return res.status(409).json({ error: 'report_unavailable_for_review' });
    return res.json(result.rows[0]);
  });
  return router;
}

export async function readApprovedVisitMetric(pool) {
  // For this slice publish only an aggregate. Any missing photo grant, denial, or withdrawal suppresses the report.
  const { rows: [metric] } = await pool.query(`
    SELECT count(*)::integer AS value, max(e.entry_date)::text AS "asOf"
    FROM field_entry e
    JOIN field_entry_review r USING (field_entry_id, revision)
    WHERE e.deleted_at IS NULL AND e.review_status = 'approved' AND r.decision = 'approved' AND e.entry_type = 'visit'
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
  `);
  return metric.value ? {
    status: 'published', asOf: metric.asOf, source: 'Reviewed SRCA field reports',
    metrics: [{ key: 'field-visits', title: 'Verified field visits', value: metric.value }],
  } : { status: 'awaiting_approved_reports', asOf: null, metrics: [] };
}
