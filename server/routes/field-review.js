import { Router } from 'express';
import { getVerifiedStaff, requireStaffRoles } from '../lib/staff-access.js';

export function createFieldReviewRouter(pool, verifyStaff) {
  const router = Router();
  const readReports = requireStaffRoles('admin', 'editor', 'viewer');

  router.use(verifyStaff);
  router.get('/reports', readReports, async (_req, res) => {
    const counts = await pool.query(
      "SELECT count(*)::integer AS pending FROM field_entry WHERE review_status = 'pending'",
    );
    const reports = await pool.query(`
      SELECT e.field_entry_id AS id, p.project_name AS project,
             e.entry_date::text AS date, e.entry_type AS type, e.note,
             e.review_status AS status
      FROM field_entry e
      JOIN project_or_business p USING (project_id)
      ORDER BY (e.review_status = 'pending') DESC, e.recorded_at DESC, e.field_entry_id DESC
      LIMIT 50
    `);
    res.json({
      pending: counts.rows[0].pending,
      reports: reports.rows,
      canReview: getVerifiedStaff(res).role === 'admin',
    });
  });

  router.post('/reports/:id/review', requireStaffRoles('admin'), async (req, res) => {
    const id = Number(req.params.id);
    const decision = req.body?.decision;
    if (!/^[1-9][0-9]*$/.test(req.params.id) || id > 2147483647
      || !['approved', 'rejected'].includes(decision)) {
      return res.status(400).json({ error: 'invalid_review' });
    }
    const { staffId } = getVerifiedStaff(res);
    // The pending-only update and reviewer record succeed together. A second reviewer cannot overwrite the first.
    const result = await pool.query(`
      WITH changed AS (
        UPDATE field_entry SET review_status = $2
        WHERE field_entry_id = $1 AND review_status = 'pending'
        RETURNING field_entry_id
      )
      INSERT INTO field_entry_review (field_entry_id, reviewer_subject, decision)
      SELECT field_entry_id, $3, $2 FROM changed
      RETURNING field_entry_id AS id, decision AS status
    `, [id, decision, staffId]);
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
    JOIN field_entry_review r USING (field_entry_id)
    WHERE e.review_status = 'approved' AND r.decision = 'approved' AND e.entry_type = 'visit'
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
