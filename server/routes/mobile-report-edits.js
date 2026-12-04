import { createHash } from 'node:crypto';
import { getVerifiedStaff, requireStaffRoles } from '../lib/staff-access.js';
import { metricFields, reportSchemaVersion } from '../lib/report-fields.mjs';

const reportId = /^[A-Za-z0-9_-]{8,100}$/u;
const operationId = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/u;
const metricKeys = [...new Set(Object.values(metricFields).flat())];
const editableReport = `
  SELECT id, client_created_at, project, community, visit_date::text AS visit_date,
         pillar, entry_type, payload, photo_count, review_status, content_revision
  FROM mobile_field_reports WHERE id = $1 AND recorder_sub = $2
`;

function editableFields(report) {
  return {
    project: report.project, community: report.community, visitDate: report.visit_date,
    pillar: report.pillar, otherPillar: report.payload.otherPillar ?? '', notes: report.payload.notes ?? '',
    ...Object.fromEntries(metricKeys.map(key => [key, report.payload[key] ?? ''])),
  };
}

async function reportEditState(db, id, operation) {
  const { rows: [state] } = await db.query(`
    SELECT EXISTS(SELECT 1 FROM field_entry WHERE mobile_report_id = $1) AS linked,
           EXISTS(SELECT 1 FROM mobile_field_report_conflict WHERE report_id = $1 AND status = 'open') AS conflicted,
           (SELECT c.status FROM mobile_field_report_edit_receipt r
            JOIN mobile_field_report_conflict c USING (conflict_id)
            WHERE r.report_id = $1 AND r.operation_id = $2) AS conflict_status
  `, [id, operation]);
  return state;
}

export function registerMobileReportEdits(router, pool, verifyStaff, normalizeReport, writeAudit) {
  const staffOnly = [verifyStaff, requireStaffRoles('editor', 'admin')];
  router.get('/reports/:id/edit', ...staffOnly, async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const { id } = req.params;
    const operation = req.query.operationId;
    if (!reportId.test(id) || (operation !== undefined && (typeof operation !== 'string' || !operationId.test(operation)))) {
      return res.status(400).json({ error: 'invalid_report_edit' });
    }
    const { rows: [report] } = await pool.query(editableReport, [id, getVerifiedStaff(res).staffId]);
    if (!report) return res.status(404).json({ error: 'report_not_found' });
    const state = await reportEditState(pool, id, operation ?? null);
    return res.json({
      id, fields: editableFields(report), entryType: report.entry_type, revision: report.content_revision,
      editable: report.review_status === 'pending' && !state.linked, conflictStatus: state.conflict_status,
    });
  });

  router.patch('/reports/:id/edit', ...staffOnly, async (req, res) => {
    const { id } = req.params;
    const { operationId: operation, baseRevision, fields } = req.body ?? {};
    if (!reportId.test(id) || typeof operation !== 'string' || !operationId.test(operation)
      || !Number.isInteger(baseRevision) || baseRevision < 1 || baseRevision > 2147483647
      || !fields || typeof fields !== 'object' || Array.isArray(fields)) {
      return res.status(400).json({ error: 'invalid_report_edit' });
    }
    const actor = getVerifiedStaff(res).staffId;
    const client = await pool.connect();
    let committed = false;
    try {
      await client.query('BEGIN');
      const { rows: [report] } = await client.query(editableReport + ' FOR UPDATE', [id, actor]);
      if (!report) return res.status(404).json({ error: 'report_not_found' });
      const keys = Object.keys(editableFields(report)).sort();
      if (keys.length !== Object.keys(fields).length || keys.some(key => typeof fields[key] !== 'string')) {
        return res.status(400).json({ error: 'invalid_report_fields' });
      }
      const requestHash = createHash('sha256').update(JSON.stringify([baseRevision, ...keys.map(key => fields[key])])).digest('hex');
      const { rows: [receipt] } = await client.query(`
        SELECT revision, conflict_id, request_hash FROM mobile_field_report_edit_receipt
        WHERE report_id = $1 AND operation_id = $2
      `, [id, operation]);
      if (receipt && receipt.request_hash !== requestHash) {
        return res.status(400).json({ error: 'edit_operation_reused' });
      }
      let revision = receipt?.revision ?? report.content_revision;
      let conflictId = receipt?.conflict_id ?? null;
      if (!receipt) {
        const state = await reportEditState(client, id, null);
        if (report.review_status !== 'pending' || state.linked || baseRevision > revision) {
          return res.status(409).json({ error: 'report_not_editable' });
        }
        const payload = { ...report.payload };
        const edited = normalizeReport({
          id, project: fields.project, community: fields.community, visitDate: fields.visitDate, pillar: fields.pillar,
          createdAt: new Date(report.client_created_at).getTime(), entryType: report.entry_type, photoCount: report.photo_count,
          payload: { ...payload, ...Object.fromEntries(['notes', 'otherPillar', ...metricKeys].map(key => [key, fields[key]])) },
        });
        if (edited.error) return res.status(400).json({ error: edited.error });
        for (const key of ['notes', ...metricKeys]) payload[key] = edited.payload[key];
        if (payload.schemaVersion === reportSchemaVersion) payload.otherPillar = edited.payload.otherPillar;
        if (baseRevision < revision || state.conflicted) {
          const { rows: [conflict] } = await client.query(`
            INSERT INTO mobile_field_report_conflict
              (report_id, incoming_recorder_sub, incoming_client_created_at, incoming_project, incoming_community,
               incoming_visit_date, incoming_pillar, incoming_entry_type, incoming_payload, incoming_photo_count)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10) RETURNING conflict_id
          `, [id, actor, report.client_created_at, edited.project, edited.community, edited.visitDate,
            edited.pillar, report.entry_type, JSON.stringify(payload), report.photo_count]);
          conflictId = conflict.conflict_id;
          await writeAudit(client, id, actor, 'report_conflict_recorded');
        } else {
          const { rows: [updated] } = await client.query(`
            UPDATE mobile_field_reports
            SET project = $2, community = $3, visit_date = $4, pillar = $5, payload = $6::jsonb,
                updated_at = clock_timestamp()
            WHERE id = $1 RETURNING content_revision
          `, [id, edited.project, edited.community, edited.visitDate, edited.pillar, JSON.stringify(payload)]);
          revision = updated.content_revision;
          await writeAudit(client, id, actor, 'report_edited');
        }
        await client.query(`
          INSERT INTO mobile_field_report_edit_receipt (report_id, operation_id, request_hash, revision, conflict_id)
          VALUES ($1, $2, $3, $4, $5)
        `, [id, operation, requestHash, revision, conflictId]);
      }
      await client.query('COMMIT');
      committed = true;
      return conflictId === null ? res.json({ revision })
        : res.status(409).json({ error: 'report_edit_conflict', conflictId });
    } finally {
      try {
        if (!committed) await client.query('ROLLBACK');
      } finally {
        client.release();
      }
    }
  });
}
