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

  router.get('/reports/metrics', readReports, async (_req, res) => {
    const { rows: [counts] } = await pool.query(`
      SELECT count(*) FILTER (WHERE review_status = 'pending')::integer AS pending,
             count(*) FILTER (WHERE review_status = 'approved')::integer AS approved
      FROM field_entry WHERE deleted_at IS NULL
    `);
    res.json(counts);
  });

  router.post('/reports/:id/consents', addReports, async (req, res) => {
    const id = Number(req.params.id);
    const { photoId = null, person, minor, guardian = '', guardianConsent, given, date } = req.body ?? {};
    const consentedAt = typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)
      ? new Date(date + 'T00:00:00Z') : null;
    if (!positiveId(id) || (photoId !== null && !positiveId(photoId))
      || typeof person !== 'string' || !person.trim() || person.length > 120
      || typeof guardian !== 'string' || guardian.length > 120 || /\0/u.test(person + guardian)
      || typeof minor !== 'boolean' || typeof given !== 'boolean' || typeof guardianConsent !== 'boolean'
      || (minor && given && (!guardian.trim() || !guardianConsent))
      || !consentedAt || !Number.isFinite(consentedAt.getTime()) || date.startsWith('0000')
      || consentedAt.toISOString().slice(0, 10) !== date
      || date > new Intl.DateTimeFormat('sv-SE', { timeZone: 'Pacific/Guadalcanal',
        year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())) {
      return res.status(400).json({ error: 'invalid_consent' });
    }
    // Lock the report so evidence cannot be added after a concurrent approval.
    const { rowCount } = await pool.query(`
      WITH pending AS (
        SELECT field_entry_id FROM field_entry
        WHERE field_entry_id = $1 AND deleted_at IS NULL AND review_status = 'pending'
        FOR UPDATE
      )
      INSERT INTO entry_person_consent (field_entry_id, photo_id, person_name, is_minor, guardian_name,
        guardian_consent_recorded, consent_recorded, consented_at, recorded_by_subject)
      SELECT f.field_entry_id, $2, $3, $4, $5, $6, $7,
        $8::timestamp AT TIME ZONE 'Pacific/Guadalcanal', $9
      FROM pending f WHERE $2::int IS NULL OR EXISTS (
        SELECT 1 FROM entry_photo WHERE field_entry_id = f.field_entry_id AND photo_id = $2
      )
      ON CONFLICT ON CONSTRAINT uq_entry_person_consent DO NOTHING
    `, [id, photoId, person.trim(), minor, minor ? guardian.trim() || null : null, minor && guardianConsent,
      given, date, getVerifiedStaff(res).staffId]);
    return rowCount ? res.status(201).json({ saved: true }) : res.status(409).json({ error: 'consent_unavailable' });
  });

  router.post('/reports/:id/consents/:consentId/withdraw', addReports, async (req, res) => {
    const id = Number(req.params.id);
    const consentId = Number(req.params.consentId);
    if (!positiveId(id) || !positiveId(consentId)) return res.status(400).json({ error: 'invalid_consent' });
    const { rowCount } = await pool.query(`
      UPDATE entry_person_consent c
      SET withdrawn_at = coalesce(c.withdrawn_at, statement_timestamp()),
          withdrawn_by_subject = coalesce(c.withdrawn_by_subject, $3)
      FROM field_entry e
      WHERE c.field_entry_id = $1 AND c.consent_id = $2 AND c.field_entry_id = e.field_entry_id
        AND e.deleted_at IS NULL
    `, [id, consentId, getVerifiedStaff(res).staffId]);
    return rowCount ? res.status(204).end() : res.status(404).json({ error: 'consent_not_found' });
  });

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
    const summary = req.body?.publicMapSummary ?? '';
    if (!/^[1-9][0-9]*$/.test(req.params.id) || id > 2147483647
      || !['approved', 'rejected'].includes(decision) || !positiveId(req.body?.revision)
      || typeof summary !== 'string' || summary.length > 240 || /\0/u.test(summary)
      || (decision === 'rejected' && summary.trim())) {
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
      INSERT INTO field_entry_review (field_entry_id, reviewer_subject, decision, revision, public_map_summary)
      SELECT field_entry_id, $3, $2, revision, $5 FROM changed
      RETURNING field_entry_id AS id, decision AS status
    `, [id, decision, staffId, req.body.revision, summary.trim() || null]);
    if (!result.rowCount) return res.status(409).json({ error: 'report_unavailable_for_review' });
    return res.json(result.rows[0]);
  });
  return router;
}
