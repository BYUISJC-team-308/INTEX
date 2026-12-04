import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { getVerifiedStaff, requireStaffRoles } from '../lib/staff-access.js';
import { createAuditEvent } from '../lib/audit-event.js';
import { normalizeInquiryEmail, normalizeInquiryRetryKey } from '../lib/inquiry-protection.js';
import { identifier } from '../lib/crm-contacts.js';
import {
  SAMPLE_UNIVERSITY_PROJECTS,
  projectPublicUniversityProject,
} from '../lib/public-catalog-seed.js';
import {
  APPLICATION_STATUSES,
  validateUniversityApplication,
} from '../lib/university-application.js';
import { createUniversityMilestonesRouter } from './university-milestones.js';
import { attachUniversityRubricAndProblemRoutes } from './university-admin.js';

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

export function createStaffUniversityRouter(pool, verifyStaff, options = {}) {
  const router = Router();
  const review = requireStaffRoles('admin', 'editor');
  const admin = requireStaffRoles('admin');
  router.use(noStore, verifyStaff);
  attachUniversityRubricAndProblemRoutes(router, {
    pool,
    fallbackRubrics: options.fallbackRubrics,
    auditLog: options.auditLog,
  });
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
  router.get('/rubric', review, async (_req, res) => {
    const { rows } = await pool.query(`
      SELECT criterion_id AS id, rubric_version AS "rubricVersion", criterion_key AS key,
             label, description, min_score AS "minScore", max_score AS "maxScore", display_order AS "displayOrder"
      FROM review_rubric_criterion
      ORDER BY rubric_version, display_order
    `);
    return res.json({ criteria: rows });
  });
  router.get('/problems/:id/applications/:applicationId', review, async (req, res) => {
    const problemId = identifier(req.params.id);
    const applicationId = identifier(req.params.applicationId);
    if (!problemId || !applicationId) {
      return res.status(400).json({ error: 'invalid_application_query' });
    }
    const { rows } = await pool.query(`
      SELECT a.application_id AS id, a.problem_id AS "problemId", a.team_name AS "teamName",
             a.university_program AS "universityProgram", a.contact_name AS "contactName",
             a.contact_email AS email, a.advisor_course AS "advisorCourse",
             a.proposal AS approach, a.experience, a.timeline, a.funding_request AS "fundingRequest",
             a.local_fit AS "localFit", a.consent_contact AS "consentContact",
             a.newsletter_opt_in AS "newsletterOptIn", a.application_status AS status,
             a.received_at AS "receivedAt",
             CASE WHEN r.application_id IS NOT NULL THEN ${reviewResult} END AS review,
             COALESCE((
               SELECT jsonb_agg(jsonb_build_object('name', m.member_name, 'role', m.member_role)
                 ORDER BY m.display_order, m.member_id)
               FROM university_application_member m WHERE m.application_id = a.application_id
             ), '[]'::jsonb) AS members,
             COALESCE((
               SELECT jsonb_agg(jsonb_build_object(
                 'previousStatus', h.previous_status, 'newStatus', h.new_status,
                 'reason', h.reason, 'changedAt', h.changed_at
               ) ORDER BY h.changed_at DESC, h.history_id DESC)
               FROM university_application_status_history h WHERE h.application_id = a.application_id
             ), '[]'::jsonb) AS "statusHistory"
      FROM university_application a
      LEFT JOIN university_application_review r USING (application_id)
      WHERE a.problem_id = $1 AND a.application_id = $2
    `, [problemId, applicationId]);
    if (!rows.length) return res.status(404).json({ error: 'application_not_found' });
    return res.json({ application: rows[0] });
  });
  router.patch('/problems/:id/applications/:applicationId/status', admin, async (req, res) => {
    const problemId = identifier(req.params.id);
    const applicationId = identifier(req.params.applicationId);
    const nextStatus = req.body?.status;
    const reason = typeof req.body?.reason === 'string' && req.body.reason.trim()
      ? boundedText(req.body.reason, 500) : null;
    if (!req.is('application/json') || !problemId || !applicationId
      || !APPLICATION_STATUSES.includes(nextStatus)
      || (req.body?.reason && !reason)) {
      return res.status(400).json({ error: 'invalid_application_status' });
    }
    const staffSubject = getVerifiedStaff(res).staffId;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const { rows: [current] } = await client.query(`
        SELECT a.application_status AS status, s.staff_user_id AS "staffUserId"
        FROM university_application a
        CROSS JOIN staff_user s
        WHERE a.problem_id = $1 AND a.application_id = $2 AND s.auth_subject = $3
        FOR UPDATE OF a
      `, [problemId, applicationId, staffSubject]);
      if (!current) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'application_not_found' });
      }
      await client.query(
        'UPDATE university_application SET application_status = $1 WHERE application_id = $2',
        [nextStatus, applicationId]
      );
      await client.query(`
        INSERT INTO university_application_status_history (application_id, previous_status, new_status, changed_by_staff_id, reason)
        VALUES ($1, $2, $3, $4, $5)
      `, [applicationId, current.status, nextStatus, current.staffUserId, reason]);
      const event = createAuditEvent({
        requestId: randomUUID(),
        actorId: staffSubject,
        surface: 'admin',
        action: 'university.application_status_changed',
        targetType: 'university_application',
        targetId: String(applicationId),
        outcome: 'allowed',
      });
      await client.query('INSERT INTO staff_audit_event VALUES ($1, $2, $3)', [event.requestId, event.occurredAt, event]);
      await client.query('COMMIT');
      return res.json({ status: nextStatus, previousStatus: current.status });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  });
  router.use(unavailable);
  return router;
}

const SLUG_OR_ID = /^(?:[a-z0-9]+(?:-[a-z0-9]+)*|[1-9][0-9]*)$/;

export function parseProjectNumericId(slugOrId) {
  const raw = String(slugOrId || '').trim().toLowerCase();
  const match = /^(?:problem-)?([1-9][0-9]*)$/.exec(raw);
  const id = match ? Number(match[1]) : null;
  return Number.isInteger(id) && id <= 2147483647 ? id : null;
}

function mapProjectRow(row) {
  return {
    id: row.problem_id,
    slug: row.slug || `problem-${row.problem_id}`,
    title: row.title,
    pillar: row.pillar_name || 'General',
    summary: row.summary || row.description,
    problemDescription: row.description,
    desiredOutcome: row.desired_outcome || null,
    constraints: row.constraints_text || null,
    srCSupport: row.sr_c_support || null,
    skillsWanted: Array.isArray(row.skills) ? row.skills : [],
    milestonesOutline: row.milestones_outline || null,
    status: row.status,
    deadline: row.deadline ? String(row.deadline).slice(0, 10) : null,
    isSample: Boolean(row.is_sample),
    approved: row.approved === true || Boolean(row.published_at),
    publishedAt: row.published_at ? new Date(row.published_at).toISOString() : null,
  };
}

const PUBLIC_PROJECT_SELECT = `
  SELECT
    p.problem_id,
    p.slug,
    p.title,
    pl.pillar_name,
    p.summary,
    p.description,
    p.desired_outcome,
    p.constraints_text,
    p.sr_c_support,
    p.milestones_outline,
    p.deadline,
    p.status,
    p.is_sample,
    p.approved,
    p.published_at,
    COALESCE((
      SELECT jsonb_agg(sk.skill_name ORDER BY sk.skill_name)
      FROM university_problem_skill sk
      WHERE sk.problem_id = p.problem_id
    ), '[]'::jsonb) AS skills
  FROM university_problem p
  LEFT JOIN pillar pl ON pl.pillar_id = p.pillar_id
  WHERE p.status IN ('open', 'closed', 'awarded')
    AND (p.approved = TRUE OR p.published_at IS NOT NULL)
`;

export function createPublicUniversityProjectsRouter({
  pool = null,
  intakeEnabled = false,
  rateLimiter = null,
  includeSamples = undefined,
  nodeEnv = process.env.NODE_ENV,
  onApplicationSaved = null,
} = {}) {
  const router = Router();
  router.use(noStore);

  const isProduction = nodeEnv === 'production';
  const allowSamples = !isProduction && (includeSamples !== undefined ? Boolean(includeSamples) : !pool);
  const intakeAvailable = Boolean(pool && intakeEnabled && typeof rateLimiter?.consume === 'function');

  router.get('/projects', async (_req, res) => {
    try {
      if (!pool) {
        const projects = allowSamples
          ? SAMPLE_UNIVERSITY_PROJECTS.map((item) =>
              projectPublicUniversityProject(item, { includeSamples: true })
            ).filter(Boolean)
          : [];
        return res.json({
          available: allowSamples,
          intakeAvailable: false,
          sampleMode: allowSamples,
          projects,
        });
      }
      const { rows } = await pool.query(
        `${PUBLIC_PROJECT_SELECT} AND ($1::boolean = TRUE OR p.is_sample = FALSE) ORDER BY p.published_at DESC NULLS LAST, p.problem_id DESC`,
        [allowSamples]
      );
      const projects = rows
        .map(mapProjectRow)
        .map((item) => projectPublicUniversityProject(item, { includeSamples: allowSamples }))
        .filter(Boolean);
      return res.json({
        available: true,
        intakeAvailable,
        sampleMode: false,
        projects,
      });
    } catch {
      return res.status(503).json({ error: 'university_board_unavailable' });
    }
  });

  router.get('/projects/:slug', async (req, res) => {
    const rawSlug = String(req.params.slug || '').trim().toLowerCase();
    if (!SLUG_OR_ID.test(rawSlug)) {
      return res.status(404).json({ error: 'project_not_found' });
    }
    try {
      if (!pool) {
        if (!allowSamples) return res.status(404).json({ error: 'project_not_found' });
        const match = SAMPLE_UNIVERSITY_PROJECTS
          .map((item) => projectPublicUniversityProject(item, { includeSamples: true }))
          .find((item) => item && (item.slug === rawSlug || String(item.id) === rawSlug));
        if (!match) return res.status(404).json({ error: 'project_not_found' });
        return res.json({ project: match, intakeAvailable: false, sampleMode: true });
      }
      const numericId = parseProjectNumericId(rawSlug);
      const { rows } = await pool.query(
        `${PUBLIC_PROJECT_SELECT} AND ($1::boolean = TRUE OR p.is_sample = FALSE) AND (p.slug = $2 OR ($3::int IS NOT NULL AND p.problem_id = $3::int)) LIMIT 1`,
        [allowSamples, rawSlug, numericId]
      );
      const projected = rows.length
        ? projectPublicUniversityProject(mapProjectRow(rows[0]), { includeSamples: allowSamples })
        : null;
      if (!projected) return res.status(404).json({ error: 'project_not_found' });
      try {
        const rubricCheck = await pool.query(`
          SELECT r.name, r.description,
                 COALESCE((
                   SELECT jsonb_agg(jsonb_build_object(
                     'name', i.name, 'description', i.description, 'maxPoints', i.max_points, 'weight', i.weight::float
                   ) ORDER BY i.display_order, i.item_id)
                   FROM review_rubric_item i WHERE i.rubric_id = r.rubric_id
                 ), '[]'::jsonb) AS criteria
          FROM university_problem p
          JOIN review_rubric r ON r.rubric_id = p.rubric_id
          WHERE p.problem_id = $1 AND p.show_rubric_publicly = TRUE AND r.archived_at IS NULL
          LIMIT 1
        `, [rows[0].problem_id]);
        if (rubricCheck.rows.length) {
          projected.publicRubric = rubricCheck.rows[0];
        }
      } catch {
        // Ignore gracefully before migration 031 is applied.
      }
      return res.json({ project: projected, intakeAvailable, sampleMode: false });
    } catch {
      return res.status(503).json({ error: 'university_board_unavailable' });
    }
  });

  router.post('/projects/:slug/applications', async (req, res) => {
    if (!intakeAvailable) {
      return res.status(503).json({ error: 'university_intake_unavailable' });
    }
    try {
      // Count every POST before validation, matching S6 inquiry protection.
      const decision = await rateLimiter.consume(normalizeInquiryEmail(req.body?.lead_email));
      if (typeof decision?.allowed !== 'boolean') throw new TypeError('Invalid rate decision');
      if (!decision.allowed) {
        const seconds = Math.max(1, Math.ceil(decision.retryAfterMs / 1_000));
        if (!Number.isFinite(seconds)) throw new TypeError('Invalid retry interval');
        return res.set('Retry-After', String(seconds)).status(429).json({ error: 'rate_limited' });
      }
    } catch {
      return res.status(503).json({ error: 'university_intake_unavailable' });
    }

    if (!req.is('application/json')) {
      return res.status(400).json({ error: 'invalid_application', fieldErrors: { form: 'JSON request required.' } });
    }

    const retryKey = normalizeInquiryRetryKey(req.get('Idempotency-Key'));
    if (!retryKey) {
      return res.status(400).json({
        error: 'invalid_application',
        fieldErrors: { form: 'Missing submission retry key.' },
      });
    }

    const slugParam = String(req.params.slug || '').trim().toLowerCase();
    const validation = validateUniversityApplication({
      ...req.body,
      project_id: req.body?.project_id || slugParam,
    });
    if (!validation.valid) {
      return res.status(400).json({
        error: validation.tooFast ? 'submission_too_fast' : 'invalid_application',
        fieldErrors: validation.fieldErrors,
      });
    }
    if (validation.honeypot) {
      return res.status(202).json({ received: true });
    }

    const appData = validation.data;
    const numericId = parseProjectNumericId(appData.projectId);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const existingRetry = await client.query(
        'SELECT application_id AS id FROM university_application WHERE retry_key = $1',
        [retryKey]
      );
      if (existingRetry.rows.length > 0) {
        await client.query('COMMIT');
        return res.status(200).json({ received: true, replay: true });
      }

      // Only open, approved, non-sample projects accept real applications.
      const { rows: [openProject] } = await client.query(`
        SELECT problem_id AS id
        FROM university_problem
        WHERE (slug = $1 OR ($2::int IS NOT NULL AND problem_id = $2::int))
          AND status = 'open'
          AND (approved = TRUE OR published_at IS NOT NULL)
          AND is_sample = FALSE
        FOR SHARE
      `, [appData.projectId, numericId]);

      if (!openProject) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'project_not_open' });
      }

      const { rows: [inserted] } = await client.query(`
        INSERT INTO university_application (
          problem_id, team_name, university_program, contact_name, contact_email,
          advisor_course, proposal, experience, timeline, funding_request,
          local_fit, consent_contact, newsletter_opt_in, application_status, retry_key
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'new', $14)
        ON CONFLICT (problem_id, contact_email) DO NOTHING
        RETURNING application_id AS id
      `, [
        openProject.id,
        appData.teamName,
        appData.universityProgram,
        appData.leadName,
        appData.leadEmail,
        appData.advisorCourse,
        appData.approach,
        appData.experience,
        appData.timeline,
        appData.fundingRequest,
        appData.localFit,
        appData.consentContact,
        appData.newsletterOptIn,
        retryKey,
      ]);

      if (!inserted) {
        await client.query('COMMIT');
        return res.status(202).json({ received: true });
      }

      for (const member of appData.teamMembers) {
        await client.query(`
          INSERT INTO university_application_member (application_id, member_name, member_role, display_order)
          VALUES ($1, $2, $3, $4)
        `, [inserted.id, member.memberName, member.memberRole, member.displayOrder]);
      }

      await client.query(`
        INSERT INTO university_application_status_history (application_id, previous_status, new_status, reason)
        VALUES ($1, NULL, 'new', 'Submitted via public University Project Board')
      `, [inserted.id]);

      await client.query('COMMIT');

      if (typeof onApplicationSaved === 'function') {
        // S7 notification hook: never fakes email sending and never blocks a saved application.
        Promise.resolve(onApplicationSaved({
          applicationId: String(inserted.id),
          projectId: String(openProject.id),
          submitterEmail: appData.leadEmail,
        })).catch(() => {});
      }

      return res.status(201).json({ received: true, status: 'new' });
    } catch {
      await client.query('ROLLBACK').catch(() => {});
      return res.status(503).json({ error: 'university_intake_unavailable' });
    } finally {
      client.release();
    }
  });

  router.use(unavailable);
  return router;
}
