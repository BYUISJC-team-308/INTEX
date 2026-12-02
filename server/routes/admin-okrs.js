import { Router } from 'express';
import { requireStaffRoles } from '../lib/staff-access.js';
import { identifier } from '../lib/crm-contacts.js';

function calendarDate(value) {
  if (typeof value !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function resultInput(body = {}) {
  if (!body || typeof body !== 'object') return null;
  const text = (value) => typeof value === 'string' && value.trim().length <= 150 && !value.includes('\0') ? value.trim() : '';
  const number = (value) => typeof value === 'string' && /^\d{1,10}(?:\.\d{1,2})?$/.test(value) ? value : null;
  const objective = text(body.objective);
  const title = text(body.title);
  const target = number(body.target);
  if (!objective || !title || !target || Number(target) <= 0) return null;
  if (body.mode === 'manual') {
    const progress = number(body.manualValue);
    return progress === null ? null : [objective, title, target, progress, null, null, null, null];
  }
  const metricId = identifier(body.metricId);
  const projectId = identifier(body.projectId);
  if (body.mode !== 'automatic' || !calendarDate(body.startsOn) || !calendarDate(body.endsOn)
    || body.startsOn > body.endsOn || (body.metricId && !metricId) || (body.projectId && !projectId)) return null;
  return [objective, title, target, null, metricId, projectId, body.startsOn, body.endsOn];
}

export function createAdminOkrRouter(pool) {
  const router = Router();
  const write = requireStaffRoles('admin');
  router.get('/', requireStaffRoles('admin', 'editor', 'viewer'), async (_req, res) => {
    const { rows } = await pool.query(`
      SELECT k.result_id AS id, k.objective, k.title, k.target::text, k.manual_value::text AS "manualValue",
        k.metric_type_id AS "metricId", k.project_id AS "projectId", k.starts_on::text AS "startsOn",
        k.ends_on::text AS "endsOn", k.revision, m.metric_name AS "metricName", p.project_name AS "projectName",
        coalesce(k.manual_value, (
          SELECT CASE WHEN k.metric_type_id IS NULL THEN count(e.field_entry_id) ELSE coalesce(sum(v.metric_value), 0) END
          FROM field_entry e LEFT JOIN field_entry_metric v ON v.field_entry_id = e.field_entry_id AND v.metric_type_id = k.metric_type_id
          WHERE e.review_status = 'approved' AND e.deleted_at IS NULL AND e.entry_date BETWEEN k.starts_on AND k.ends_on
            AND (k.project_id IS NULL OR e.project_id = k.project_id)
        ))::text AS progress
      FROM admin_key_result k LEFT JOIN metric_type m USING (metric_type_id)
      LEFT JOIN project_or_business p USING (project_id) ORDER BY k.result_id
    `);
    return res.json({ results: rows });
  });
  async function save(req, res) {
    const result = resultInput(req.body);
    const id = identifier(req.params.id);
    const revision = identifier(req.body?.revision);
    if (!result || (req.params.id !== undefined && (!id || !revision))) {
      return res.status(400).json({ error: 'invalid_key_result' });
    }
    try {
      const { rowCount } = id ? await pool.query(`
        UPDATE admin_key_result SET (objective, title, target, manual_value, metric_type_id,
          project_id, starts_on, ends_on) = ($1,$2,$3,$4,$5,$6,$7,$8), revision = revision + 1
        WHERE result_id = $9 AND revision = $10
      `, [...result, id, revision]) : await pool.query(`
        INSERT INTO admin_key_result (objective,title,target,manual_value,metric_type_id,project_id,starts_on,ends_on)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
      `, result);
      if (!rowCount) return res.status(409).json({ error: 'key_result_changed' });
      return res.status(id ? 200 : 201).json({ saved: true });
    } catch (error) {
      if (error.code === '23503') return res.status(400).json({ error: 'invalid_key_result' });
      throw error;
    }
  }
  router.post('/', write, save);
  router.put('/:id', write, save);
  return router;
}
