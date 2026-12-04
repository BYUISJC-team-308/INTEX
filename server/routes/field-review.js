import { Router } from 'express';
import { getVerifiedStaff, requireStaffRoles } from '../lib/staff-access.js';
import { getReportCity, positiveId, reportInput, reportOptions, saveReport, writeReport as writeFieldReport } from '../lib/field-reports.js';
import { randomUUID } from 'node:crypto';
import { createAdminOkrRouter } from './admin-okrs.js';
import { createStaffAuditStore } from '../lib/audit-store.js';
import { metrics as mobileMetrics } from '../lib/report-fields.mjs';

const unlinkedMobile = `NOT EXISTS (
  SELECT 1 FROM field_entry WHERE mobile_report_id = mobile_field_reports.id
)`;
const mobilePendingQuery = `SELECT count(*)::integer AS pending FROM mobile_field_reports
  WHERE review_status = 'pending' AND ${unlinkedMobile}`;

const reportTitle = 'coalesce(m.project, p.project_name)';
const reportOrders = {
  recent: 'e.recorded_at DESC, e.field_entry_id DESC',
  date: 'e.entry_date DESC, e.field_entry_id DESC',
  name: `lower(${reportTitle}), e.field_entry_id DESC`,
  location: 'e.city_key NULLS LAST, e.field_entry_id DESC',
  creator: 'lower(s.staff_name), e.field_entry_id DESC',
};

const reviewReport = `
  WITH changed AS (
    UPDATE field_entry SET review_status = $2
    WHERE field_entry_id = $1 AND review_status = 'pending' AND revision = $4 AND deleted_at IS NULL
    RETURNING field_entry_id, revision
  )
  INSERT INTO field_entry_review (field_entry_id, reviewer_subject, decision, revision, public_map_summary)
  SELECT field_entry_id, $3, $2, revision, $5 FROM changed
  RETURNING field_entry_id AS id, decision AS status
`;

async function matchSubmittedReport(db, { project, community, pillar }) {
  const town = community.trim().toLowerCase();
  const city = getReportCity(town.split(',')[0].trim());
  if (!city || (town !== city.key && town !== city.name.toLowerCase())) return null;

  // Free-text submissions may be new or ambiguous. Only use unique catalog matches.
  const { rows: [match] } = await db.query(`
    SELECT
      (SELECT min(project_id) FROM project_or_business
        WHERE lower(btrim(project_name)) = lower(btrim($1)) HAVING count(*) = 1) AS "projectId",
      (SELECT min(pillar_id) FROM pillar
        WHERE lower(btrim(pillar_name)) = lower(btrim($2)) HAVING count(*) = 1) AS "pillarId"
  `, [project, pillar]);
  return match.projectId && match.pillarId ? { ...match, cityKey: city.key } : null;
}

export function createFieldReviewRouter(pool, verifyStaff, { mobilePool } = {}) {
  const router = Router();
  const readReports = requireStaffRoles('admin', 'editor', 'viewer');
  const addReports = requireStaffRoles('admin', 'editor');
  const manageReports = requireStaffRoles('admin');

  async function auditedQuery(res, action, targetId, sql, values) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const result = await client.query(sql, values);
      if (result.rowCount) {
        for (const id of Array.isArray(targetId) ? targetId : [targetId]) {
          await createStaffAuditStore(client).record({
            requestId: randomUUID(), actorId: getVerifiedStaff(res).staffId,
            surface: 'admin', action, targetType: 'field_entry',
            targetId: id == null ? null : String(id), outcome: 'allowed',
          });
        }
      }
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  router.use(verifyStaff);
  router.use('/okrs', createAdminOkrRouter(pool));
  router.get('/reports', readReports, async (req, res) => {
    const { view = 'all', sort = 'recent' } = req.query;
    const offset = req.query.offset === undefined ? 0 : Number(req.query.offset);
    if (!['all', 'pending', 'past', 'approved', 'rejected'].includes(view) || typeof sort !== 'string' || !Object.hasOwn(reportOrders, sort)
      || !Number.isSafeInteger(offset) || offset < 0 || offset > 2147483647 || Array.isArray(req.query.offset)) {
      return res.status(400).json({ error: 'invalid_report_filters' });
    }
    const counts = await pool.query(
      "SELECT count(*)::integer AS pending FROM field_entry WHERE review_status = 'pending' AND deleted_at IS NULL",
    );
    const reports = await pool.query(`
      SELECT e.field_entry_id AS id, ${reportTitle} AS title, p.project_name AS project, e.project_id AS "projectId",
             e.entry_date::text AS date, e.entry_type AS type, e.note,
             coalesce(m.received_at, e.recorded_at) AS "submittedAt",
             e.review_status AS status, e.activity, e.city_key AS "cityKey", e.revision, e.mobile_report_id AS "mobileReportId",
             CASE WHEN m.id IS NOT NULL THEN jsonb_build_object('project', m.project, 'community', m.community, 'pillar', m.pillar)
             END AS "mobileSource",
             m.payload->>'otherPillar' AS "submittedOtherPillar", m.payload->'coordinates' AS "submittedCoordinates",
             ARRAY(SELECT position FROM mobile_report_photo WHERE report_id = m.id ORDER BY position) AS "mobilePhotos",
               m.photo_count AS "mobilePhotoCount", m.expects_photo_upload AS "mobileExpectsPhotos",
               m.payload->'consent' = 'true'::jsonb AS "mobileConsent",
             (SELECT public_map_summary FROM field_entry_review r WHERE r.field_entry_id = e.field_entry_id
               AND r.revision = e.revision AND r.decision = 'approved') AS "publicSummary",
             e.latitude, e.longitude, s.staff_name AS recorder,
             coalesce((SELECT array_agg(pillar_id ORDER BY pillar_id) FROM field_entry_pillar
                       WHERE field_entry_id = e.field_entry_id), ARRAY[p.pillar_id]) AS "categoryIds",
             coalesce((SELECT jsonb_agg(jsonb_build_object('id', metric_type_id, 'value', metric_value))
                       FROM field_entry_metric WHERE field_entry_id = e.field_entry_id), '[]') AS metrics,
             ARRAY(SELECT photo_id FROM entry_photo WHERE field_entry_id = e.field_entry_id ORDER BY photo_id) AS photos,
             ARRAY(SELECT photo_id FROM entry_photo WHERE field_entry_id = e.field_entry_id AND inline_jpeg IS NOT NULL ORDER BY photo_id) AS "viewablePhotos",
             coalesce((SELECT jsonb_agg(jsonb_build_object('id', consent_id, 'photoId', photo_id,
                'person', person_name, 'minor', is_minor, 'guardian', guardian_name,
                'guardianConsent', guardian_consent_recorded, 'given', consent_recorded,
                'consentedAt', consented_at, 'withdrawnAt', withdrawn_at))
                FROM entry_person_consent WHERE field_entry_id = e.field_entry_id), '[]') AS consents
      FROM field_entry e
      JOIN project_or_business p USING (project_id)
      JOIN staff_user s ON s.staff_user_id = e.recorded_by_staff_id
      LEFT JOIN mobile_field_reports m ON m.id = e.mobile_report_id
      WHERE e.deleted_at IS NULL AND ($1 = 'all' OR e.review_status = $1
        OR ($1 = 'past' AND e.review_status IN ('approved', 'rejected')))
      ORDER BY (e.review_status = 'pending') DESC, ${reportOrders[sort]}
      LIMIT 51 OFFSET $2
    `, [view, offset]);
    const { role } = getVerifiedStaff(res);
    res.json({
      pending: counts.rows[0].pending,
      reports: reports.rows.slice(0, 50),
      next: reports.rows.length > 50 ? offset + 50 : null,
      canReview: role === 'admin',
      canAdd: role === 'admin' || role === 'editor',
    });
  });

  router.get('/reports/mobile', readReports, async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const { view = 'pending' } = req.query;
    const offset = req.query.offset === undefined ? 0 : Number(req.query.offset);
    if (!['pending', 'past', 'approved', 'rejected'].includes(view) || !Number.isInteger(offset)
      || offset < 0 || offset > 2147483647 || Array.isArray(req.query.offset)) {
      return res.status(400).json({ error: 'invalid_report_filters' });
    }
    if (!mobilePool) return res.json({ reports: [], pending: 0, next: null });

    const pageSize = 25;
    const [page, count] = await Promise.all([
      mobilePool.query(`
        SELECT id, project, community, pillar, visit_date::text AS "visitDate", entry_type AS "entryType",
               payload->>'otherPillar' AS "otherPillar", payload->'coordinates' AS coordinates,
               received_at AS "receivedAt", review_status AS status, photo_count AS "photoCount", expects_photo_upload AS "expectsPhotos",
               ARRAY(SELECT position FROM mobile_report_photo WHERE report_id = mobile_field_reports.id ORDER BY position) AS "mobilePhotos",
               payload->'consent' = 'true'::jsonb AS consent, payload->>'notes' AS notes,
               payload->'staffReview'->>'reason' AS "denialReason",
               payload->>'peopleServed' AS "peopleServed", payload->>'employees' AS employees,
               payload->>'hours' AS hours, payload->>'revenue' AS revenue
        FROM mobile_field_reports
        WHERE (review_status = $3 OR ($3 = 'past' AND review_status IN ('approved', 'rejected')))
          AND ${unlinkedMobile}
        ORDER BY CASE WHEN $3 = 'pending' THEN received_at ELSE updated_at END DESC, id DESC LIMIT $1 OFFSET $2
      `, [pageSize + 1, offset, view]),
      mobilePool.query(mobilePendingQuery),
    ]);
    return res.json({
      reports: page.rows.slice(0, pageSize),
      pending: count.rows[0].pending,
      next: page.rows.length > pageSize ? offset + pageSize : null,
      canReview: getVerifiedStaff(res).role === 'admin',
    });
  });

  router.get('/reports/mobile/conflicts', readReports, async (_req, res) => {
    res.set('Cache-Control', 'no-store');
    if (!mobilePool) return res.json({ conflicts: [] });
    try {
      const { rows } = await mobilePool.query(`
        SELECT c.conflict_id AS "conflictId", c.report_id AS "reportId", c.received_at AS "receivedAt",
               m.project AS "existingProject", m.community AS "existingCommunity",
               m.visit_date::text AS "existingVisitDate", m.pillar AS "existingPillar",
               m.payload->>'otherPillar' AS "existingOtherPillar",
               m.entry_type AS "existingEntryType", m.photo_count AS "existingPhotoCount",
               m.payload->>'notes' AS "existingNotes", m.payload->>'peopleServed' AS "existingPeopleServed",
               m.payload->>'employees' AS "existingEmployees", m.payload->>'hours' AS "existingHours",
               m.payload->>'revenue' AS "existingRevenue", m.review_status AS "existingStatus",
               c.incoming_project AS "incomingProject", c.incoming_community AS "incomingCommunity",
               c.incoming_visit_date::text AS "incomingVisitDate", c.incoming_pillar AS "incomingPillar",
               c.incoming_payload->>'otherPillar' AS "incomingOtherPillar",
               c.incoming_entry_type AS "incomingEntryType", c.incoming_photo_count AS "incomingPhotoCount",
               c.incoming_payload->>'notes' AS "incomingNotes", c.incoming_payload->>'peopleServed' AS "incomingPeopleServed",
               c.incoming_payload->>'employees' AS "incomingEmployees", c.incoming_payload->>'hours' AS "incomingHours",
               c.incoming_payload->>'revenue' AS "incomingRevenue"
        FROM mobile_field_report_conflict c
        JOIN mobile_field_reports m ON m.id = c.report_id
        WHERE c.status = 'open'
        ORDER BY c.received_at DESC, c.conflict_id DESC
        LIMIT 25
      `);
      return res.json({ conflicts: rows });
    } catch (error) {
      if (error?.code === '42P01') return res.json({ conflicts: [] });
      throw error;
    }
  });

  router.post('/reports/mobile/conflicts/:conflictId/resolve', manageReports, async (req, res) => {
    if (!mobilePool) return res.status(404).json({ error: 'mobile_review_unavailable' });
    const conflictId = Number(req.params.conflictId);
    const { choice } = req.body ?? {};
    if (!positiveId(conflictId) || !['keep_existing', 'use_incoming'].includes(choice)) {
      return res.status(400).json({ error: 'invalid_conflict_resolution' });
    }

    const { staffId } = getVerifiedStaff(res);
    const client = await pool.connect();
    let committed = false;
    try {
      await client.query('BEGIN');
      const { rows: [conflict] } = await client.query(`
        SELECT conflict_id, report_id, incoming_client_created_at, incoming_project, incoming_community,
               incoming_visit_date, incoming_pillar, incoming_entry_type, incoming_payload, incoming_photo_count, status
        FROM mobile_field_report_conflict WHERE conflict_id = $1 FOR UPDATE
      `, [conflictId]);
      if (!conflict) return res.status(404).json({ error: 'conflict_not_found' });
      if (conflict.status !== 'open') return res.status(409).json({ error: 'conflict_already_resolved' });

      const { rows: [report] } = await client.query(
        'SELECT id, review_status FROM mobile_field_reports WHERE id = $1 FOR UPDATE',
        [conflict.report_id],
      );
      if (!report) return res.status(404).json({ error: 'mobile_report_not_found' });

      if (choice === 'use_incoming') {
        const { rows: [linked] } = await client.query(
          'SELECT field_entry_id FROM field_entry WHERE mobile_report_id = $1',
          [conflict.report_id],
        );
        if (linked || report.review_status !== 'pending') {
          return res.status(409).json({ error: 'report_unavailable_for_review' });
        }
        await client.query(`
          UPDATE mobile_field_reports
          SET client_created_at = $2, project = $3, community = $4, visit_date = $5,
              pillar = $6, entry_type = $7, payload = $8::jsonb, photo_count = $9,
              updated_at = clock_timestamp()
          WHERE id = $1
        `, [
          conflict.report_id, conflict.incoming_client_created_at, conflict.incoming_project,
          conflict.incoming_community, conflict.incoming_visit_date, conflict.incoming_pillar,
          conflict.incoming_entry_type, JSON.stringify(conflict.incoming_payload), conflict.incoming_photo_count,
        ]);
      }

      const nextStatus = choice === 'use_incoming' ? 'resolved_incoming' : 'resolved_existing';
      await client.query(`
        UPDATE mobile_field_report_conflict
        SET status = $2, resolved_by_staff_id = (SELECT staff_user_id FROM staff_user WHERE auth_subject = $3),
            resolved_at = clock_timestamp()
        WHERE conflict_id = $1
      `, [conflictId, nextStatus, staffId]);

      await createStaffAuditStore(client).record({
        requestId: randomUUID(), actorId: staffId, surface: 'admin',
        action: 'report.mobile_conflict_resolve', targetType: 'mobile_field_report_conflict',
        targetId: String(conflictId), outcome: 'allowed',
      });

      await client.query('COMMIT');
      committed = true;
      return res.json({ conflictId, status: nextStatus, reportId: conflict.report_id });
    } finally {
      try {
        if (!committed) await client.query('ROLLBACK');
      } finally {
        client.release();
      }
    }
  });

  async function handleMobileReport(req, res, decision) {
    if (!mobilePool) return res.status(404).json({ error: 'mobile_review_unavailable' });
    const { id } = req.params;
    const { projectId, cityKey, pillarId, reason, publicMapSummary = '' } = req.body ?? {};
    const automaticMatch = decision === 'approved' && projectId === undefined && cityKey === undefined && pillarId === undefined;
    if (!/^[A-Za-z0-9_-]{8,100}$/.test(id)) {
      return res.status(400).json({ error: 'invalid_report_options' });
    }
    if (decision === 'rejected') {
      if (reason !== undefined && (typeof reason !== 'string' || !reason.trim() || reason.length > 500 || /\0/u.test(reason))) {
        return res.status(400).json({ error: 'invalid_denial_reason' });
      }
    } else if ((!automaticMatch && (!positiveId(projectId) || !positiveId(pillarId)))
      || typeof publicMapSummary !== 'string' || publicMapSummary.length > 240 || /\0/u.test(publicMapSummary)) {
      return res.status(400).json({ error: 'invalid_report_options' });
    }

    const { staffId } = getVerifiedStaff(res);
    const client = await pool.connect();
    let committed = false;
    async function finish(body, status = 200) {
      await client.query('COMMIT');
      committed = true;
      return res.status(status).json(body);
    }
    async function reviewOriginal() {
      await client.query(`
        UPDATE mobile_field_reports SET review_status = $2, updated_at = clock_timestamp(),
          payload = CASE WHEN $3::text IS NULL THEN payload
            ELSE jsonb_set(payload, '{staffReview}', jsonb_build_object('reason', $3::text)) END
        WHERE id = $1
      `, [id, decision, decision === 'rejected' ? reason?.trim() ?? null : null]);
      await createStaffAuditStore(client).record({
        requestId: randomUUID(), actorId: staffId, surface: 'admin',
        action: decision === 'rejected' ? 'report.mobile_deny' : 'report.mobile_approve',
        targetType: 'mobile_field_report', targetId: id, outcome: 'allowed',
      });
      return finish({ id, status: decision });
    }

    try {
      await client.query('BEGIN');
      const { rows: [source] } = await client.query(`
        SELECT recorder_sub, project, community, pillar, visit_date::text, entry_type, payload, photo_count, review_status, expects_photo_upload,
               (SELECT count(*) FROM mobile_report_photo WHERE report_id = $1)::integer AS uploaded
        FROM mobile_field_reports WHERE id = $1 FOR UPDATE
      `, [id]);
      if (!source) return res.status(404).json({ error: 'mobile_report_not_found' });
      const { rows: [existing] } = await client.query(
        'SELECT field_entry_id AS id, revision, deleted_at FROM field_entry WHERE mobile_report_id = $1', [id],
      );
      if (existing && (existing.deleted_at || decision)) {
        return res.status(409).json({ error: 'report_unavailable_for_review' });
      }
      if (existing) return res.json({ id: existing.id, revision: existing.revision });
      if (decision !== 'rejected' && source.expects_photo_upload && source.uploaded < source.photo_count) {
        return res.status(409).json({ error: 'photos_still_syncing' });
      }
      if (source.review_status !== 'pending') return res.status(409).json({ error: 'report_unavailable_for_review' });
      if (decision === 'rejected') return await reviewOriginal();
      if ((source.photo_count || source.entry_type === 'Story') && source.payload.consent !== true) {
        if (automaticMatch) return await reviewOriginal();
        return res.status(422).json({ error: 'mobile_evidence_unavailable' });
      }
      const mapping = automaticMatch ? await matchSubmittedReport(client, source) : { projectId, cityKey, pillarId };
      if (!mapping) return await reviewOriginal();

      const type = source.entry_type.toLowerCase();
      const { rows: metricOptions } = await client.query(`
        SELECT metric_name, metric_type_id AS id FROM metric_type
        JOIN entry_type_metric USING (metric_type_id) WHERE entry_type = $1
      `, [type]);
      const metrics = [];
      for (const [key, { name }] of Object.entries(mobileMetrics)) {
        const raw = source.payload[key];
        if (raw == null || raw === '') continue;
        const option = metricOptions.find((item) => item.metric_name === name);
        if (!option || !/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(raw) || Number(raw) > 9999999999.99) {
          if (automaticMatch) return await reviewOriginal();
          return res.status(422).json({ error: 'mobile_measurement_unavailable', field: key });
        }
        metrics.push({ id: option.id, value: Number(raw) });
      }
      const report = reportInput({
        projectId: mapping.projectId, cityKey: mapping.cityKey, categoryIds: [mapping.pillarId],
        type, metrics, activity: '', note: source.payload.notes ?? '',
        date: source.visit_date, clientEntryId: randomUUID(),
      }, true);
      if (!report) {
        if (automaticMatch) return await reviewOriginal();
        return res.status(400).json({ error: 'invalid_report_options' });
      }
      const result = await writeFieldReport(client, report, source.recorder_sub, undefined, (db, row) =>
        createStaffAuditStore(db).record({
          requestId: randomUUID(), actorId: staffId, surface: 'admin',
          action: 'report.mobile_match', targetType: 'field_entry', targetId: String(row.id), outcome: 'allowed',
        }), id);
      if (result.error) {
        if (automaticMatch && result.error === 'report_duplicate_or_staff_unmapped') return await reviewOriginal();
        return res.status(result.status).json({ error: result.error });
      }
      if (decision === 'approved') {
        const { rowCount } = await client.query(reviewReport, [
          result.row.id, decision, staffId, result.row.revision, publicMapSummary.trim() || null,
        ]);
        if (!rowCount) return res.status(409).json({ error: 'report_unavailable_for_review' });
        await createStaffAuditStore(client).record({
          requestId: randomUUID(), actorId: staffId, surface: 'admin',
          action: 'report.review', targetType: 'field_entry', targetId: String(result.row.id), outcome: 'allowed',
        });
      }
      return await finish(decision ? { ...result.row, status: decision } : result.row, result.status);
    } finally {
      try {
        if (!committed) await client.query('ROLLBACK');
      } finally {
        client.release();
      }
    }
  }

  router.post('/reports/mobile/:id/match', manageReports, (req, res) => handleMobileReport(req, res));
  router.post('/reports/mobile/:id/review', manageReports, (req, res) => {
    const { decision } = req.body ?? {};
    if (!['approved', 'rejected'].includes(decision)) {
      return res.status(400).json({ error: 'invalid_review' });
    }
    return handleMobileReport(req, res, decision);
  });

  router.get('/reports/options', readReports, async (_req, res) => res.json(await reportOptions(pool)));
  router.get('/reports/pending-selection', manageReports, async (_req, res) => {
    const { rows } = await pool.query(`
      SELECT field_entry_id AS id, revision FROM field_entry
      WHERE review_status = 'pending' AND deleted_at IS NULL ORDER BY field_entry_id LIMIT 5001
    `);
    if (rows.length > 5000) return res.status(422).json({ error: 'review_in_pages' });
    return res.json({ reports: rows });
  });
  router.get('/reports/mobile/:id/photos/:position', manageReports, async (req, res) => {
    res.set('Cache-Control', 'private, no-store');
    if (!/^[1-4]$/.test(req.params.position)) return res.status(404).end();
    const { rows } = await pool.query(`
      SELECT p.media_type, p.image_bytes FROM mobile_report_photo p
      JOIN mobile_field_reports m ON m.id = p.report_id
      WHERE p.report_id = $1 AND p.position = $2 AND m.payload->'consent' = 'true'::jsonb
        AND NOT EXISTS (SELECT 1 FROM field_entry e WHERE e.mobile_report_id = m.id AND
          (e.deleted_at IS NOT NULL OR EXISTS (SELECT 1 FROM entry_person_consent c
            WHERE c.field_entry_id = e.field_entry_id AND c.withdrawn_at IS NOT NULL)))
    `, [req.params.id, Number(req.params.position)]);
    if (!rows.length) return res.status(404).end();
    return res.set('X-Content-Type-Options', 'nosniff').type(rows[0].media_type).send(rows[0].image_bytes);
  });
  router.get('/reports/:id/photos/:photoId', readReports, async (req, res) => {
    const id = Number(req.params.id);
    const photoId = Number(req.params.photoId);
    if (!positiveId(id) || !positiveId(photoId)) return res.status(400).end();
    const { rows } = await pool.query(`
      SELECT inline_jpeg FROM entry_photo JOIN field_entry USING (field_entry_id)
      WHERE field_entry_id = $1 AND photo_id = $2 AND deleted_at IS NULL AND inline_jpeg IS NOT NULL
        AND (NOT $3::bool OR (review_status = 'approved' AND EXISTS (
          SELECT 1 FROM entry_person_consent c WHERE c.field_entry_id = $1 AND c.photo_id = $2
            AND c.consent_recorded AND c.withdrawn_at IS NULL
            AND (NOT c.is_minor OR c.guardian_consent_recorded)
        ) AND EXISTS (
          SELECT 1 FROM entry_person_consent c WHERE c.field_entry_id = $1 AND c.photo_id IS NULL
            AND c.consent_recorded AND c.withdrawn_at IS NULL
            AND (NOT c.is_minor OR c.guardian_consent_recorded)
        ) AND NOT EXISTS (
          SELECT 1 FROM entry_person_consent c WHERE c.field_entry_id = $1 AND (c.photo_id = $2 OR c.photo_id IS NULL)
            AND (NOT c.consent_recorded OR c.withdrawn_at IS NOT NULL OR (c.is_minor AND NOT c.guardian_consent_recorded))
        )))
    `, [id, photoId, req.query.forPost === '1']);
    if (!rows.length) return res.status(404).end();
    return res.set('X-Content-Type-Options', 'nosniff').type('image/jpeg').send(rows[0].inline_jpeg);
  });
  router.get('/reports/:id/post-eligibility', readReports, async (req, res) => {
    const id = Number(req.params.id);
    if (!positiveId(id)) return res.status(400).end();
    const { rowCount } = await pool.query(`
      SELECT 1 FROM field_entry e WHERE e.field_entry_id = $1
        AND e.review_status = 'approved' AND e.deleted_at IS NULL AND NOT EXISTS (
          SELECT 1 FROM entry_person_consent c WHERE c.field_entry_id = e.field_entry_id AND c.photo_id IS NULL
            AND (NOT c.consent_recorded OR c.withdrawn_at IS NOT NULL OR (c.is_minor AND NOT c.guardian_consent_recorded))
        )
    `, [id]);
    return res.json({ eligible: Boolean(rowCount) });
  });
  router.post('/reports/:id/photos', addReports, async (req, res) => {
    const id = Number(req.params.id);
    const { image, revision } = req.body ?? {};
    if (!positiveId(id) || (revision !== undefined && !positiveId(revision))
      || typeof image !== 'string' || image.length > 533360
      || !/^data:image\/jpeg;base64,[a-zA-Z0-9+/]+={0,2}$/.test(image)) {
      return res.status(400).json({ error: 'invalid_report_photo' });
    }
    const bytes = Buffer.from(image.slice(23), 'base64');
    if (bytes.length < 10 || bytes.length > 400000 || bytes.readUInt16BE(0) !== 0xffd8
      || bytes.readUInt16BE(bytes.length - 2) !== 0xffd9) return res.status(400).json({ error: 'invalid_report_photo' });
    const { rows } = await auditedQuery(res, 'report.photo_add', id, `
      WITH pending AS (
        UPDATE field_entry SET revision = revision + 1
        WHERE field_entry_id = $1 AND deleted_at IS NULL AND review_status = 'pending'
          AND ($4::int IS NULL OR revision = $4)
        RETURNING field_entry_id, revision
      ), attached AS (
        INSERT INTO entry_photo (field_entry_id, photo_url, inline_jpeg)
        SELECT field_entry_id, $2, $3 FROM pending
        RETURNING photo_id AS id, field_entry_id
      )
      SELECT id, revision FROM attached JOIN pending USING (field_entry_id)
    `, [id, 'private-upload:' + randomUUID(), bytes, revision ?? null]);
    if (!rows.length) return res.status(409).json({ error: 'report_changed' });
    return res.status(201).json(rows[0]);
  });

  router.get('/reports/metrics', readReports, async (_req, res) => {
    // The staff dashboard needs queue totals only. Count linked Android reports through field_entry to avoid double-counting.
    const { rows: [counts] } = await pool.query(`
      SELECT count(*) FILTER (WHERE review_status = 'pending')::integer AS pending,
             count(*) FILTER (WHERE review_status = 'approved')::integer AS approved
      FROM field_entry WHERE deleted_at IS NULL
    `);
    if (mobilePool) {
      try {
        const { rows: [mobile] } = await mobilePool.query(mobilePendingQuery);
        counts.pending += mobile.pending;
      } catch {
        // Keep the staff-entered totals visible when the Android inbox cannot be queried.
        counts.mobileUnavailable = true;
      }
    }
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
    const { rowCount } = await auditedQuery(res, 'report.consent_add', id, `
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
    const { rowCount } = await auditedQuery(res, 'report.consent_withdraw', id, `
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
    const staffId = getVerifiedStaff(res).staffId;
    const result = await saveReport(pool, report, staffId, id, (client, row) =>
      createStaffAuditStore(client).record({
        requestId: randomUUID(), actorId: staffId, surface: 'admin',
        action: id === undefined ? 'report.create' : 'report.update',
        targetType: 'field_entry', targetId: String(row.id), outcome: 'allowed',
      }));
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
    const { rowCount } = await auditedQuery(res, 'report.delete', id, `
      UPDATE field_entry SET deleted_at = clock_timestamp(), deleted_by_subject = $3, revision = revision + 1
      WHERE field_entry_id = $1 AND revision = $2 AND deleted_at IS NULL
    `, [id, req.body.revision, getVerifiedStaff(res).staffId]);
    if (!rowCount) return res.status(409).json({ error: 'report_changed' });
    return res.status(204).end();
  });

  router.post('/reports/review-batch', manageReports, async (req, res) => {
    const items = req.body?.reports;
    if (!Array.isArray(items) || !items.length || items.length > 5000
      || !items.every((item) => positiveId(item?.id) && positiveId(item?.revision))
      || new Set(items.map(({ id }) => id)).size !== items.length) {
      return res.status(400).json({ error: 'invalid_review_batch' });
    }
    const { rowCount } = await auditedQuery(res, 'report.review_batch', items.map(({ id }) => id), `
      WITH requested AS (SELECT * FROM jsonb_to_recordset($1) AS x(id int, revision int)),
      eligible AS MATERIALIZED (
        SELECT e.field_entry_id, e.revision FROM field_entry e JOIN requested r
          ON r.id = e.field_entry_id AND r.revision = e.revision
        WHERE e.review_status = 'pending' AND e.deleted_at IS NULL
        ORDER BY e.field_entry_id FOR UPDATE OF e
      ), changed AS (
        UPDATE field_entry e SET review_status = 'approved' FROM eligible
        WHERE e.field_entry_id = eligible.field_entry_id AND (SELECT count(*) FROM eligible) = $2
        RETURNING e.field_entry_id, e.revision
      )
      INSERT INTO field_entry_review (field_entry_id, reviewer_subject, decision, revision)
      SELECT field_entry_id, $3, 'approved', revision FROM changed
    `, [JSON.stringify(items), items.length, getVerifiedStaff(res).staffId]);
    if (rowCount !== items.length) return res.status(409).json({ error: 'report_unavailable_for_review' });
    return res.json({ approved: rowCount });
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
    const result = await auditedQuery(res, 'report.review', id, reviewReport,
      [id, decision, staffId, req.body.revision, summary.trim() || null]);
    if (!result.rowCount) return res.status(409).json({ error: 'report_unavailable_for_review' });
    return res.json(result.rows[0]);
  });
  return router;
}
