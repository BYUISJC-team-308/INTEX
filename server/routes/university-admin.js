import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { createAuditEvent } from '../lib/audit-event.js';
import { getVerifiedStaff, requireStaffRoles } from '../lib/staff-access.js';
import {
  DEFAULT_REVIEW_RUBRIC,
  validateRubricInput,
  validateUniversityProblemInput,
} from '../lib/admin-catalog-stores.js';

const POSITIVE_INT = /^[1-9]\d{0,9}$/;

export function createInMemoryRubricStore() {
  let nextRubricId = 2;
  let nextItemId = 10;
  const rubrics = [structuredClone(DEFAULT_REVIEW_RUBRIC)];
  const projectLinks = new Map(); // problemId -> { rubricId, showRubricPublicly }

  return {
    list() {
      return rubrics.slice().sort((a, b) => Number(Boolean(a.archivedAt)) - Number(Boolean(b.archivedAt)) || a.id - b.id);
    },
    get(id) {
      return rubrics.find((r) => r.id === Number(id)) || null;
    },
    create(draft) {
      if (rubrics.some((r) => r.name.toLowerCase() === draft.name.toLowerCase())) return { conflict: 'rubric_name_exists' };
      if (draft.isDefault) rubrics.forEach((r) => { r.isDefault = false; });
      const record = {
        id: nextRubricId++,
        name: draft.name,
        description: draft.description,
        isDefault: Boolean(draft.isDefault),
        archivedAt: null,
        criteria: draft.criteria.map((c) => ({ id: nextItemId++, ...c })),
      };
      rubrics.push(record);
      return { record };
    },
    update(id, draft) {
      const record = rubrics.find((r) => r.id === Number(id));
      if (!record) return { notFound: true };
      if (rubrics.some((r) => r.id !== record.id && r.name.toLowerCase() === draft.name.toLowerCase())) {
        return { conflict: 'rubric_name_exists' };
      }
      if (draft.isDefault) rubrics.forEach((r) => { r.isDefault = false; });
      record.name = draft.name;
      record.description = draft.description;
      record.isDefault = Boolean(draft.isDefault);
      record.criteria = draft.criteria.map((c) => ({ id: nextItemId++, ...c }));
      return { record };
    },
    duplicate(id) {
      const source = rubrics.find((r) => r.id === Number(id));
      if (!source) return { notFound: true };
      let copyName = `${source.name} (Copy)`;
      let n = 2;
      while (rubrics.some((r) => r.name.toLowerCase() === copyName.toLowerCase())) {
        copyName = `${source.name} (Copy ${n++})`;
      }
      const record = {
        id: nextRubricId++,
        name: copyName,
        description: source.description,
        isDefault: false,
        archivedAt: null,
        criteria: source.criteria.map((c) => ({ ...c, id: nextItemId++ })),
      };
      rubrics.push(record);
      return { record };
    },
    archive(id, archived = true) {
      const record = rubrics.find((r) => r.id === Number(id));
      if (!record) return { notFound: true };
      record.archivedAt = archived ? new Date().toISOString() : null;
      if (archived) record.isDefault = false;
      return { record };
    },
    attach(problemId, rubricId, showRubricPublicly) {
      if (rubricId !== null && !rubrics.some((r) => r.id === Number(rubricId) && !r.archivedAt)) {
        return { notFound: true };
      }
      projectLinks.set(Number(problemId), {
        rubricId: rubricId === null ? null : Number(rubricId),
        showRubricPublicly: Boolean(showRubricPublicly),
      });
      return { link: projectLinks.get(Number(problemId)) };
    },
    getAttachment(problemId) {
      return projectLinks.get(Number(problemId)) || { rubricId: null, showRubricPublicly: false };
    },
  };
}

/**
 * Mounts U1 Rubric management + extended Open Problem management routes onto
 * the staff university router without altering any existing M17/M18 routes.
 */
export function attachUniversityRubricAndProblemRoutes(router, {
  pool = null,
  fallbackRubrics = createInMemoryRubricStore(),
  auditLog = null,
} = {}) {
  const read = requireStaffRoles('admin', 'editor', 'viewer');
  const write = requireStaffRoles('admin', 'editor');

  async function recordAudit(client, actorId, action, targetType, targetId) {
    const event = createAuditEvent({
      requestId: randomUUID(),
      actorId,
      surface: 'admin',
      action,
      targetType,
      targetId: String(targetId),
      outcome: 'allowed',
    });
    if (client) {
      await client.query(
        'INSERT INTO staff_audit_event (request_id, occurred_at, event) VALUES ($1, $2, $3)',
        [event.requestId, event.occurredAt, event]
      );
    } else if (Array.isArray(auditLog)) {
      auditLog.push(event);
    }
  }

  async function hasRubricTable() {
    if (!pool) return false;
    try {
      const { rows } = await pool.query("SELECT to_regclass('public.review_rubric') AS tbl");
      return Boolean(rows[0]?.tbl);
    } catch {
      return false;
    }
  }

  async function loadDbRubrics() {
    const { rows } = await pool.query(`
      SELECT r.rubric_id AS id, r.name, r.description, r.is_default AS "isDefault", r.archived_at AS "archivedAt",
             COALESCE((
               SELECT jsonb_agg(jsonb_build_object(
                 'id', i.item_id, 'key', i.criterion_key, 'name', i.name, 'description', i.description,
                 'maxPoints', i.max_points, 'weight', i.weight::float, 'displayOrder', i.display_order
               ) ORDER BY i.display_order, i.item_id)
               FROM review_rubric_item i WHERE i.rubric_id = r.rubric_id
             ), '[]'::jsonb) AS criteria
      FROM review_rubric r
      ORDER BY r.archived_at NULLS FIRST, r.is_default DESC, r.rubric_id ASC
    `);
    return rows;
  }

  // --- Rubrics CRUD ---
  router.get('/rubrics', read, async (_req, res) => {
    try {
      const { role } = getVerifiedStaff(res);
      const rubrics = (await hasRubricTable()) ? await loadDbRubrics() : fallbackRubrics.list();
      return res.json({ rubrics, canEdit: role === 'admin' || role === 'editor' });
    } catch {
      return res.status(503).json({ error: 'rubrics_unavailable' });
    }
  });

  router.post('/rubrics', write, async (req, res) => {
    const validated = validateRubricInput(req.body);
    if (validated.error) return res.status(400).json({ error: 'invalid_rubric', message: validated.error });
    const draft = validated.value;
    const { staffId } = getVerifiedStaff(res);

    try {
      if (!(await hasRubricTable())) {
        const result = fallbackRubrics.create(draft);
        if (result.conflict) return res.status(409).json({ error: 'rubric_name_exists', message: 'A rubric with that name already exists.' });
        await recordAudit(null, staffId, 'university.rubric_created', 'review_rubric', result.record.id);
        return res.status(201).json({ rubric: result.record });
      }
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        if (draft.isDefault) await client.query('UPDATE review_rubric SET is_default = FALSE WHERE is_default = TRUE');
        const { rows: [staff] } = await client.query('SELECT staff_user_id FROM staff_user WHERE auth_subject = $1', [staffId]);
        const { rows: [created] } = await client.query(
          `INSERT INTO review_rubric (name, description, is_default, created_by_staff_id)
           VALUES ($1, $2, $3, $4) RETURNING rubric_id`,
          [draft.name, draft.description, draft.isDefault, staff?.staff_user_id ?? null]
        );
        for (const item of draft.criteria) {
          await client.query(
            `INSERT INTO review_rubric_item (rubric_id, criterion_key, name, description, max_points, weight, display_order)
             VALUES ($1,$2,$3,$4,$5,$6,$7)`,
            [created.rubric_id, item.key, item.name, item.description, item.maxPoints, item.weight, item.displayOrder]
          );
        }
        await recordAudit(client, staffId, 'university.rubric_created', 'review_rubric', created.rubric_id);
        await client.query('COMMIT');
        const all = await loadDbRubrics();
        return res.status(201).json({ rubric: all.find((r) => r.id === created.rubric_id) });
      } catch (error) {
        await client.query('ROLLBACK');
        if (error.code === '23505') return res.status(409).json({ error: 'rubric_name_exists', message: 'A rubric with that name already exists.' });
        throw error;
      } finally {
        client.release();
      }
    } catch {
      return res.status(503).json({ error: 'rubrics_unavailable' });
    }
  });

  router.put('/rubrics/:rubricId', write, async (req, res) => {
    if (!POSITIVE_INT.test(String(req.params.rubricId || ''))) return res.status(400).json({ error: 'invalid_rubric_id' });
    const rubricId = Number(req.params.rubricId);
    const validated = validateRubricInput(req.body);
    if (validated.error) return res.status(400).json({ error: 'invalid_rubric', message: validated.error });
    const draft = validated.value;
    const { staffId } = getVerifiedStaff(res);

    try {
      if (!(await hasRubricTable())) {
        const result = fallbackRubrics.update(rubricId, draft);
        if (result.notFound) return res.status(404).json({ error: 'rubric_not_found' });
        if (result.conflict) return res.status(409).json({ error: 'rubric_name_exists', message: 'A rubric with that name already exists.' });
        await recordAudit(null, staffId, 'university.rubric_updated', 'review_rubric', rubricId);
        return res.json({ rubric: result.record });
      }
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        if (draft.isDefault) await client.query('UPDATE review_rubric SET is_default = FALSE WHERE rubric_id <> $1', [rubricId]);
        const { rowCount } = await client.query(
          'UPDATE review_rubric SET name = $2, description = $3, is_default = $4, updated_at = statement_timestamp() WHERE rubric_id = $1',
          [rubricId, draft.name, draft.description, draft.isDefault]
        );
        if (!rowCount) {
          await client.query('ROLLBACK');
          return res.status(404).json({ error: 'rubric_not_found' });
        }
        await client.query('DELETE FROM review_rubric_item WHERE rubric_id = $1', [rubricId]);
        for (const item of draft.criteria) {
          await client.query(
            `INSERT INTO review_rubric_item (rubric_id, criterion_key, name, description, max_points, weight, display_order)
             VALUES ($1,$2,$3,$4,$5,$6,$7)`,
            [rubricId, item.key, item.name, item.description, item.maxPoints, item.weight, item.displayOrder]
          );
        }
        await recordAudit(client, staffId, 'university.rubric_updated', 'review_rubric', rubricId);
        await client.query('COMMIT');
        const all = await loadDbRubrics();
        return res.json({ rubric: all.find((r) => r.id === rubricId) });
      } catch (error) {
        await client.query('ROLLBACK');
        if (error.code === '23505') return res.status(409).json({ error: 'rubric_name_exists', message: 'A rubric with that name already exists.' });
        throw error;
      } finally {
        client.release();
      }
    } catch {
      return res.status(503).json({ error: 'rubrics_unavailable' });
    }
  });

  router.post('/rubrics/:rubricId/duplicate', write, async (req, res) => {
    if (!POSITIVE_INT.test(String(req.params.rubricId || ''))) return res.status(400).json({ error: 'invalid_rubric_id' });
    const rubricId = Number(req.params.rubricId);
    const { staffId } = getVerifiedStaff(res);
    try {
      if (!(await hasRubricTable())) {
        const result = fallbackRubrics.duplicate(rubricId);
        if (result.notFound) return res.status(404).json({ error: 'rubric_not_found' });
        await recordAudit(null, staffId, 'university.rubric_duplicated', 'review_rubric', result.record.id);
        return res.status(201).json({ rubric: result.record });
      }
      const allBefore = await loadDbRubrics();
      const source = allBefore.find((r) => r.id === rubricId);
      if (!source) return res.status(404).json({ error: 'rubric_not_found' });
      const copyName = `${source.name} (Copy ${Date.now().toString().slice(-4)})`.slice(0, 120);
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const { rows: [staff] } = await client.query('SELECT staff_user_id FROM staff_user WHERE auth_subject = $1', [staffId]);
        const { rows: [created] } = await client.query(
          'INSERT INTO review_rubric (name, description, is_default, created_by_staff_id) VALUES ($1,$2,FALSE,$3) RETURNING rubric_id',
          [copyName, source.description, staff?.staff_user_id ?? null]
        );
        for (const item of source.criteria) {
          await client.query(
            `INSERT INTO review_rubric_item (rubric_id, criterion_key, name, description, max_points, weight, display_order)
             VALUES ($1,$2,$3,$4,$5,$6,$7)`,
            [created.rubric_id, item.key, item.name, item.description, item.maxPoints, item.weight, item.displayOrder]
          );
        }
        await recordAudit(client, staffId, 'university.rubric_duplicated', 'review_rubric', created.rubric_id);
        await client.query('COMMIT');
        const allAfter = await loadDbRubrics();
        return res.status(201).json({ rubric: allAfter.find((r) => r.id === created.rubric_id) });
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    } catch {
      return res.status(503).json({ error: 'rubrics_unavailable' });
    }
  });

  router.post('/rubrics/:rubricId/archive', write, async (req, res) => {
    if (!POSITIVE_INT.test(String(req.params.rubricId || ''))) return res.status(400).json({ error: 'invalid_rubric_id' });
    const rubricId = Number(req.params.rubricId);
    const { staffId } = getVerifiedStaff(res);
    try {
      if (!(await hasRubricTable())) {
        const result = fallbackRubrics.archive(rubricId, true);
        if (result.notFound) return res.status(404).json({ error: 'rubric_not_found' });
        await recordAudit(null, staffId, 'university.rubric_archived', 'review_rubric', rubricId);
        return res.json({ rubric: result.record });
      }
      const { rowCount } = await pool.query(
        'UPDATE review_rubric SET archived_at = statement_timestamp(), is_default = FALSE WHERE rubric_id = $1',
        [rubricId]
      );
      if (!rowCount) return res.status(404).json({ error: 'rubric_not_found' });
      await recordAudit(pool, staffId, 'university.rubric_archived', 'review_rubric', rubricId);
      return res.json({ archived: true, id: rubricId });
    } catch {
      return res.status(503).json({ error: 'rubrics_unavailable' });
    }
  });

  // --- Attach / detach rubric on a university problem & toggle public rubric display ---
  router.put('/problems/:id/rubric', write, async (req, res) => {
    if (!POSITIVE_INT.test(String(req.params.id || ''))) return res.status(400).json({ error: 'invalid_problem_id' });
    const problemId = Number(req.params.id);
    const rawRubricId = req.body?.rubricId;
    const rubricId = rawRubricId === null || rawRubricId === '' || rawRubricId === undefined
      ? null
      : (POSITIVE_INT.test(String(rawRubricId)) ? Number(rawRubricId) : NaN);
    if (Number.isNaN(rubricId)) return res.status(400).json({ error: 'invalid_rubric_id' });
    const showRubricPublicly = Boolean(req.body?.showRubricPublicly);
    const { staffId } = getVerifiedStaff(res);

    try {
      if (!(await hasRubricTable())) {
        const result = fallbackRubrics.attach(problemId, rubricId, showRubricPublicly);
        if (result.notFound) return res.status(404).json({ error: 'rubric_not_found' });
        await recordAudit(null, staffId, 'university.problem_rubric_updated', 'university_problem', problemId);
        return res.json({ problemId, ...result.link });
      }
      if (rubricId !== null) {
        const { rows } = await pool.query('SELECT rubric_id FROM review_rubric WHERE rubric_id = $1 AND archived_at IS NULL', [rubricId]);
        if (!rows.length) return res.status(404).json({ error: 'rubric_not_found' });
      }
      const { rowCount } = await pool.query(
        'UPDATE university_problem SET rubric_id = $2, show_rubric_publicly = $3 WHERE problem_id = $1',
        [problemId, rubricId, showRubricPublicly]
      );
      if (!rowCount) return res.status(404).json({ error: 'problem_not_found' });
      await recordAudit(pool, staffId, 'university.problem_rubric_updated', 'university_problem', problemId);
      return res.json({ problemId, rubricId, showRubricPublicly });
    } catch {
      return res.status(503).json({ error: 'rubrics_unavailable' });
    }
  });

  // --- Extended Open Problem edit/update (U1) ---
  router.put('/problems/:id', write, async (req, res) => {
    if (!POSITIVE_INT.test(String(req.params.id || ''))) return res.status(400).json({ error: 'invalid_problem_id' });
    const problemId = Number(req.params.id);
    const validated = validateUniversityProblemInput(req.body);
    if (validated.error) return res.status(400).json({ error: 'invalid_problem', message: validated.error });
    const draft = validated.value;
    const { staffId } = getVerifiedStaff(res);

    if (!pool) {
      return res.status(503).json({ error: 'university_board_unavailable' });
    }
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const pillarNorm = draft.pillar === 'Clean water & shelter' ? 'Basic Human Needs' : draft.pillar;
      const { rows: pillarRows } = await client.query(
        'SELECT pillar_id FROM pillar WHERE pillar_name = $1 OR pillar_name = $2 LIMIT 1',
        [draft.pillar, pillarNorm]
      );
      const pillarId = pillarRows[0]?.pillar_id ?? null;
      const { rowCount } = await client.query(
        `UPDATE university_problem SET
          title = $2, slug = $3, pillar_id = coalesce($4, pillar_id), summary = $5,
          description = $6, desired_outcome = $7, constraints_text = $8, sr_c_support = $9,
          milestones_outline = $10, deadline = $11, is_sample = $12,
          rubric_id = $13, show_rubric_publicly = $14
         WHERE problem_id = $1`,
        [
          problemId, draft.title, draft.slug, pillarId, draft.summary, draft.problemDescription,
          draft.desiredOutcome, draft.constraints, draft.srCSupport, draft.milestonesOutline,
          draft.deadline, draft.isSample, draft.rubricId, draft.showRubricPublicly,
        ]
      );
      if (!rowCount) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'problem_not_found' });
      }
      await client.query('DELETE FROM university_problem_skill WHERE problem_id = $1', [problemId]);
      for (const skill of draft.skillsWanted) {
        await client.query(
          'INSERT INTO university_problem_skill (problem_id, skill_name) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          [problemId, skill]
        );
      }
      await recordAudit(client, staffId, 'university.problem_edited', 'university_problem', problemId);
      await client.query('COMMIT');
      return res.json({ saved: true, id: problemId });
    } catch (error) {
      await client.query('ROLLBACK');
      if (error.code === '23505') return res.status(409).json({ error: 'slug_exists', message: 'Another project already uses that slug.' });
      throw error;
    } finally {
      client.release();
    }
  });

  router.post('/problems/:id/archive', write, async (req, res) => {
    if (!POSITIVE_INT.test(String(req.params.id || ''))) return res.status(400).json({ error: 'invalid_problem_id' });
    const problemId = Number(req.params.id);
    const { staffId } = getVerifiedStaff(res);
    if (!pool) return res.status(503).json({ error: 'university_board_unavailable' });
    const { rowCount } = await pool.query(
      "UPDATE university_problem SET archived_at = statement_timestamp(), status = 'closed' WHERE problem_id = $1",
      [problemId]
    );
    if (!rowCount) return res.status(404).json({ error: 'problem_not_found' });
    await recordAudit(pool, staffId, 'university.problem_archived', 'university_problem', problemId);
    return res.json({ archived: true, id: problemId });
  });
}
