import { Router } from 'express';
import { getVerifiedStaff, requireStaffRoles } from '../lib/staff-access.js';
import { identifier } from '../lib/crm-contacts.js';

function readText(value, limit) {
  if (typeof value !== 'string') return '';
  const text = value.trim();
  return text.length <= limit && !text.includes('\0') ? text : '';
}

function calendarDate(value) {
  if (typeof value !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function createUniversityMilestonesRouter(pool) {
  const router = Router({ mergeParams: true });
  router.use(requireStaffRoles('editor', 'admin'), async (req, res, next) => {
    const problemId = identifier(req.params.id);
    const applicationId = identifier(req.params.applicationId);
    if (!problemId || !applicationId) return res.status(400).json({ error: 'invalid_team' });
    const { rowCount } = await pool.query(`
      SELECT 1 FROM university_application a JOIN university_application_review r USING (application_id)
      WHERE a.problem_id = $1 AND a.application_id = $2 AND r.approved_at IS NOT NULL
    `, [problemId, applicationId]);
    if (!rowCount) return res.status(404).json({ error: 'approved_team_not_found' });
    res.locals.applicationId = applicationId;
    return next();
  });

  router.get('/', async (_req, res) => {
    const { rows } = await pool.query(`
      SELECT m.milestone_id AS id, m.title, m.target_date::text AS "targetDate", m.status, m.revision,
        COALESCE((SELECT jsonb_agg(jsonb_build_object(
          'id', p.report_id, 'reportedOn', p.reported_on, 'summary', p.summary
        ) ORDER BY p.reported_on DESC, p.report_id DESC) FROM university_milestone_report p
          WHERE p.milestone_id = m.milestone_id), '[]') AS reports,
        COALESCE((SELECT jsonb_agg(jsonb_build_object(
          'id', f.release_id, 'releasedOn', f.released_on, 'amount', f.amount_sbd::text, 'reference', f.reference
        ) ORDER BY f.released_on DESC, f.release_id DESC) FROM university_funding_release f
          WHERE f.milestone_id = m.milestone_id), '[]') AS releases
      FROM university_milestone m WHERE m.application_id = $1 ORDER BY m.target_date, m.milestone_id
    `, [res.locals.applicationId]);
    res.json({ milestones: rows });
  });

  router.post('/', async (req, res) => {
    const title = readText(req.body?.title, 150);
    const { targetDate } = req.body ?? {};
    if (!req.is('application/json') || !title || !calendarDate(targetDate)) {
      return res.status(400).json({ error: 'invalid_milestone' });
    }
    const { rows } = await pool.query(`
      INSERT INTO university_milestone (application_id, title, target_date, created_by_staff_id)
      SELECT $1, $2, $3, staff_user_id FROM staff_user WHERE auth_subject = $4
      RETURNING milestone_id AS id
    `, [res.locals.applicationId, title, targetDate, getVerifiedStaff(res).staffId]);
    if (!rows.length) return res.status(409).json({ error: 'staff_account_unavailable' });
    return res.status(201).json(rows[0]);
  });

  router.patch('/:milestoneId/status', async (req, res) => {
    const milestoneId = identifier(req.params.milestoneId);
    const { status, revision } = req.body ?? {};
    if (!req.is('application/json') || !milestoneId || !Number.isInteger(revision) || !identifier(revision)
      || !['planned', 'in_progress', 'complete'].includes(status)) {
      return res.status(400).json({ error: 'invalid_milestone_status' });
    }
    const { rows } = await pool.query(`
      UPDATE university_milestone m
      SET status = $3, revision = m.revision + 1,
          status_changed_by_staff_id = s.staff_user_id, status_changed_at = statement_timestamp()
      FROM staff_user s
      WHERE m.application_id = $1 AND m.milestone_id = $2 AND m.revision = $4 AND s.auth_subject = $5
      RETURNING m.status, m.revision
    `, [res.locals.applicationId, milestoneId, status, revision, getVerifiedStaff(res).staffId]);
    if (!rows.length) return res.status(409).json({ error: 'milestone_changed' });
    return res.json(rows[0]);
  });

  router.post('/:milestoneId/reports', async (req, res) => {
    const milestoneId = identifier(req.params.milestoneId);
    const summary = readText(req.body?.summary, 4000);
    const { reportedOn } = req.body ?? {};
    if (!req.is('application/json') || !milestoneId || !summary || !calendarDate(reportedOn)) {
      return res.status(400).json({ error: 'invalid_progress_report' });
    }
    const { rows } = await pool.query(`
      INSERT INTO university_milestone_report (milestone_id, reported_on, summary, recorded_by_staff_id)
      SELECT m.milestone_id, $3, $4, s.staff_user_id
      FROM university_milestone m CROSS JOIN staff_user s
      WHERE m.application_id = $1 AND m.milestone_id = $2 AND s.auth_subject = $5
      RETURNING report_id AS id
    `, [res.locals.applicationId, milestoneId, reportedOn, summary, getVerifiedStaff(res).staffId]);
    if (!rows.length) return res.status(409).json({ error: 'milestone_or_staff_unavailable' });
    return res.status(201).json(rows[0]);
  });

  router.post('/:milestoneId/releases', requireStaffRoles('admin'), async (req, res) => {
    const milestoneId = identifier(req.params.milestoneId);
    const reference = readText(req.body?.reference, 120);
    const { releasedOn, amount } = req.body ?? {};
    if (!req.is('application/json') || !milestoneId || !reference || !calendarDate(releasedOn)
      || typeof amount !== 'string' || !/^\d{1,10}(?:\.\d{1,2})?$/.test(amount) || Number(amount) <= 0) {
      return res.status(400).json({ error: 'invalid_funding_release' });
    }
    const { rows } = await pool.query(`
      INSERT INTO university_funding_release (milestone_id, released_on, amount_sbd, reference, recorded_by_staff_id)
      SELECT m.milestone_id, $3, $4, $5, s.staff_user_id
      FROM university_milestone m CROSS JOIN staff_user s
      WHERE m.application_id = $1 AND m.milestone_id = $2 AND s.auth_subject = $6
      ON CONFLICT (milestone_id, lower(reference)) DO NOTHING
      RETURNING release_id AS id
    `, [res.locals.applicationId, milestoneId, releasedOn, amount, reference, getVerifiedStaff(res).staffId]);
    if (!rows.length) return res.status(409).json({ error: 'funding_reference_or_milestone_unavailable' });
    return res.status(201).json(rows[0]);
  });
  return router;
}
