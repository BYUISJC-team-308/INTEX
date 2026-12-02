import { Router } from 'express';
import { getVerifiedStaff, requireStaffRoles } from '../lib/staff-access.js';
import { normalizeInquiryEmail } from '../lib/inquiry-protection.js';
import { identifier } from '../lib/crm-contacts.js';
import { createUniversityMilestonesRouter } from './university-milestones.js';

const reviewResult = `jsonb_build_object(
  'rubricVersion', r.rubric_version,
  'projectFit', r.project_fit, 'feasibility', r.feasibility,
  'teamReadiness', r.team_readiness, 'communityBenefit', r.community_benefit,
  'total', r.project_fit + r.feasibility + r.team_readiness + r.community_benefit,
  'revision', r.revision, 'approvedAt', r.approved_at
)`;

function boundedText(value, max) {
  if (typeof value !== 'string') return '';
  const text = value.trim();
  return text.length <= max && !text.includes('\0') ? text : '';
}

function noStore(_req, res, next) {
  res.set('Cache-Control', 'no-store');
  next();
}

function unavailable(_error, _req, res, _next) {
  // PostgreSQL errors can contain application contact details and proposals.
  res.status(503).json({ error: 'university_board_unavailable' });
}

export function createPublicUniversityRouter(pool) {
  const router = Router();
  router.use(noStore);
  router.get('/problems', async (_req, res) => {
    const { rows } = await pool.query(`
      SELECT problem_id AS id, title, description
      FROM university_problem WHERE status = 'open' ORDER BY published_at DESC, problem_id DESC
    `);
    res.json({ available: true, problems: rows });
  });
  router.post('/problems/:id/applications', async (req, res) => {
    const id = identifier(req.params.id);
    const { teamName, contactName, email, proposal, website } = req.body ?? {};
    const team = boundedText(teamName, 150);
    const contact = boundedText(contactName, 150);
    const address = normalizeInquiryEmail(email);
    const summary = boundedText(proposal, 4000);
    if (!req.is('application/json') || !id || !team || !contact || !address || address.length > 254 || !summary) {
      return res.status(400).json({ error: 'invalid_application' });
    }
    if (website) return res.status(202).json({ received: true });
    // A row lock serializes this acceptance with closure. Duplicate emails get the
    // same reply without changing an existing application or revealing its existence.
    const { rowCount } = await pool.query(`
      WITH open_problem AS (
        SELECT problem_id FROM university_problem WHERE problem_id = $1 AND status = 'open' FOR SHARE
      ), submitted AS (
        INSERT INTO university_application (problem_id, team_name, contact_name, contact_email, proposal)
        SELECT problem_id, $2, $3, $4, $5 FROM open_problem ON CONFLICT (problem_id, contact_email) DO NOTHING
      )
      SELECT problem_id FROM open_problem
    `, [id, team, contact, address, summary]);
    if (!rowCount) return res.status(404).json({ error: 'problem_not_open' });
    return res.status(202).json({ received: true });
  });
  router.use(unavailable);
  return router;
}

export function createStaffUniversityRouter(pool, verifyStaff) {
  const router = Router();
  const review = requireStaffRoles('admin', 'editor');
  const admin = requireStaffRoles('admin');
  router.use(noStore, verifyStaff);
  router.get('/problems', review, async (_req, res) => {
    const { rows } = await pool.query(`
      SELECT problem_id AS id, title, description, status
      FROM university_problem ORDER BY problem_id DESC
    `);
    res.json({ problems: rows, canPublish: getVerifiedStaff(res).role === 'admin' });
  });
  router.post('/problems', review, async (req, res) => {
    const title = boundedText(req.body?.title, 150);
    const description = boundedText(req.body?.description, 4000);
    if (!req.is('application/json') || !title || !description) {
      return res.status(400).json({ error: 'invalid_problem' });
    }
    const { rows } = await pool.query(`
      INSERT INTO university_problem (title, description, created_by_staff_id)
      SELECT $1, $2, staff_user_id FROM staff_user WHERE auth_subject = $3
      RETURNING problem_id AS id
    `, [title, description, getVerifiedStaff(res).staffId]);
    if (!rows.length) return res.status(409).json({ error: 'staff_account_unavailable' });
    return res.status(201).json(rows[0]);
  });
  router.patch('/problems/:id/status', admin, async (req, res) => {
    const id = identifier(req.params.id);
    const { status } = req.body ?? {};
    if (!req.is('application/json') || !id || !['open', 'closed'].includes(status)) {
      return res.status(400).json({ error: 'invalid_problem_status' });
    }
    const { rowCount } = await pool.query(`
      UPDATE university_problem p
      SET status = $2,
          published_by_staff_id = COALESCE(p.published_by_staff_id, s.staff_user_id),
          published_at = COALESCE(p.published_at, now())
      FROM staff_user s
      WHERE p.problem_id = $1 AND s.auth_subject = $3
        AND (($2 = 'open' AND p.status = 'draft') OR ($2 = 'closed' AND p.status = 'open'))
    `, [id, status, getVerifiedStaff(res).staffId]);
    if (!rowCount) return res.status(409).json({ error: 'problem_status_changed' });
    return res.json({ status });
  });
  router.get('/problems/:id/applications', review, async (req, res) => {
    const id = identifier(req.params.id);
    const before = req.query.before === undefined ? null : identifier(req.query.before);
    if (!id || (req.query.before !== undefined && !before)) {
      return res.status(400).json({ error: 'invalid_application_query' });
    }
    const { rows } = await pool.query(`
      SELECT a.application_id AS id, team_name AS "teamName", contact_name AS "contactName", contact_email AS email,
             proposal, received_at AS "receivedAt", CASE WHEN r.application_id IS NOT NULL THEN ${reviewResult} END AS review
      FROM university_application a LEFT JOIN university_application_review r USING (application_id)
      WHERE a.problem_id = $1 AND ($2::int IS NULL OR a.application_id < $2)
      ORDER BY a.application_id DESC LIMIT 51
    `, [id, before]);
    const next = rows.length > 50 ? rows[49].id : null;
    res.json({ applications: rows.slice(0, 50), next });
  });
  router.put('/problems/:id/applications/:applicationId/score', admin, async (req, res) => {
    const problemId = identifier(req.params.id);
    const applicationId = identifier(req.params.applicationId);
    const { projectFit, feasibility, teamReadiness, communityBenefit, revision } = req.body ?? {};
    const scores = [projectFit, feasibility, teamReadiness, communityBenefit];
    if (!req.is('application/json') || !problemId || !applicationId
      || (revision !== 0 && !(typeof revision === 'number' && identifier(revision)))
      || !scores.every((score) => Number.isInteger(score) && score >= 1 && score <= 5)) {
      return res.status(400).json({ error: 'invalid_application_score' });
    }
    const { rows } = await pool.query(`
      INSERT INTO university_application_review AS r (
        application_id, project_fit, feasibility, team_readiness, community_benefit, scored_by_staff_id
      )
      SELECT a.application_id, $3, $4, $5, $6, s.staff_user_id
      FROM university_application a CROSS JOIN staff_user s
      WHERE a.problem_id = $1 AND a.application_id = $2 AND s.auth_subject = $7
        AND ($8 = 0 OR EXISTS (SELECT 1 FROM university_application_review WHERE application_id = $2))
      ON CONFLICT (application_id) DO UPDATE SET
        project_fit = EXCLUDED.project_fit, feasibility = EXCLUDED.feasibility,
        team_readiness = EXCLUDED.team_readiness, community_benefit = EXCLUDED.community_benefit,
        scored_by_staff_id = EXCLUDED.scored_by_staff_id, scored_at = statement_timestamp(),
        revision = r.revision + 1
      WHERE r.revision = $8 AND r.approved_at IS NULL
      RETURNING ${reviewResult} AS review
    `, [problemId, applicationId, ...scores, getVerifiedStaff(res).staffId, revision]);
    if (!rows.length) return res.status(409).json({ error: 'application_review_changed' });
    return res.json(rows[0]);
  });
  router.post('/problems/:id/applications/:applicationId/approve', admin, async (req, res) => {
    const problemId = identifier(req.params.id);
    const applicationId = identifier(req.params.applicationId);
    const revision = req.body?.revision;
    if (!req.is('application/json') || !problemId || !applicationId || typeof revision !== 'number' || !identifier(revision)) {
      return res.status(400).json({ error: 'invalid_application_approval' });
    }
    // Approval and rescoring write the same row. The revision check binds approval to the scores the admin saw.
    const { rows } = await pool.query(`
      UPDATE university_application_review r
      SET approved_by_staff_id = s.staff_user_id, approved_at = statement_timestamp(), revision = r.revision + 1
      FROM university_application a CROSS JOIN staff_user s
      WHERE a.problem_id = $1 AND a.application_id = $2 AND r.application_id = a.application_id
        AND r.revision = $3 AND r.approved_at IS NULL AND s.auth_subject = $4
      RETURNING ${reviewResult} AS review
    `, [problemId, applicationId, revision, getVerifiedStaff(res).staffId]);
    if (!rows.length) return res.status(409).json({ error: 'application_review_changed' });
    return res.json(rows[0]);
  });
  router.use('/problems/:id/applications/:applicationId/milestones', createUniversityMilestonesRouter(pool));
  router.use(unavailable);
  return router;
}
