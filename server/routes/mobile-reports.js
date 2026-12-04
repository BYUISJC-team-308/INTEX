import { raw, Router } from 'express';
import { isDeepStrictEqual } from 'node:util';
import { getVerifiedStaff, requireStaffRoles } from '../lib/staff-access.js';
import { registerMobileReportEdits } from './mobile-report-edits.js';
import { entryTypes, metricFields, photoLimit, pillars, reportFormError, reportSchemaVersion } from '../lib/report-fields.mjs';

const allowedPillars = new Set([...pillars, 'Community development']);
const maxFieldLength = 3000;

function cleanText(value, max = 160) {
  return typeof value === 'string' ? value.replaceAll('\0', '').trim().slice(0, max) : '';
}

function validCoordinates(value) {
  if (value == null) return null;
  if (!value || !Number.isFinite(value.latitude) || !Number.isFinite(value.longitude)) return undefined;
  if (Math.abs(value.latitude) > 90 || Math.abs(value.longitude) > 180) return undefined;
  return { latitude: value.latitude, longitude: value.longitude };
}

function normalizeReport(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: 'invalid_report' };
  const id = typeof body.id === 'string' ? body.id : '';
  const project = cleanText(body.project);
  const community = cleanText(body.community);
  const visitDate = typeof body.visitDate === 'string' ? body.visitDate : '';
  const pillar = cleanText(body.pillar, 80);
  const entryType = cleanText(body.entryType, 40);
  const createdAt = body.createdAt;
  const payload = body.payload && typeof body.payload === 'object' && !Array.isArray(body.payload) ? body.payload : null;
  const photoCount = Number(body.photoCount || 0);
  const coordinates = validCoordinates(payload?.coordinates);

  if (!/^[A-Za-z0-9_-]{8,100}$/.test(id) || !project || !community) return { error: 'invalid_report' };
  const parsedDate = new Date(`${visitDate}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(visitDate) || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== visitDate) return { error: 'invalid_visit_date' };
  if (!allowedPillars.has(pillar) || !Object.hasOwn(entryTypes, entryType)) return { error: 'invalid_report_category' };
  if (!Number.isSafeInteger(createdAt) || createdAt < 0 || createdAt > Date.UTC(9999, 11, 31, 23, 59, 59, 999)) {
    return { error: 'invalid_created_at' };
  }
  if (!Number.isInteger(photoCount) || photoCount < 0 || photoCount > photoLimit) return { error: 'invalid_photo_count' };
  if (!payload || coordinates === undefined) return { error: 'invalid_report_details' };

  const needsConsent = photoCount > 0 || entryType === 'Story';
  const consent = payload.consent === true;
  const peopleNames = cleanText(payload.peopleNames, maxFieldLength);
  const currentSchema = payload.schemaVersion === reportSchemaVersion;
  if (!currentSchema && needsConsent && (!consent || !peopleNames)) return { error: 'consent_required' };

  const normalizedPayload = {
    peopleServed: cleanText(payload.peopleServed, 32),
    employees: cleanText(payload.employees, 32),
    hours: cleanText(payload.hours, 32),
    revenue: cleanText(payload.revenue, 32),
    notes: cleanText(payload.notes, maxFieldLength),
    peopleNames,
    consent: needsConsent ? consent : null,
    coordinates,
    photoCount,
    reviewStatus: 'pending',
  };
  if (currentSchema) {
    const details = { project, community, visitDate, pillar, entryType };
    const evidence = {
      otherPillar: pillar === 'Other' ? cleanText(payload.otherPillar) : '',
      storyNames: entryType === 'Story' ? cleanText(payload.storyNames, 600) : '',
      photoNames: Array.isArray(payload.photoNames) && payload.photoNames.length === photoCount
        ? payload.photoNames.map((names) => cleanText(names, 600)) : [],
    };
    const error = reportFormError(details, { ...normalizedPayload, ...evidence }, photoCount);
    if (error) return { error: 'invalid_report_fields' };
    for (const key of ['peopleServed', 'employees', 'hours', 'revenue']) {
      if (!metricFields[entryType].includes(key)) normalizedPayload[key] = '';
    }
    Object.assign(normalizedPayload, evidence, { schemaVersion: reportSchemaVersion });
  }

  return {
    id,
    createdAt: new Date(createdAt).toISOString(),
    project,
    community,
    visitDate,
    pillar,
    entryType,
    photoCount,
    payload: normalizedPayload,
  };
}

async function writeAudit(client, reportId, actorSub, action) {
  await client.query(
    'INSERT INTO mobile_field_report_audit (report_id, actor_sub, action) VALUES ($1, $2, $3)',
    [reportId, actorSub, action],
  );
}

export function createMobileReportRouter(pool, verifyStaff, { requireOwner = false } = {}) {
  const router = Router();
  if (!requireOwner) registerMobileReportEdits(router, pool, verifyStaff, normalizeReport, writeAudit);
  router.put('/reports/:id/photos/:position', verifyStaff, requireStaffRoles('editor', 'admin'),
    raw({ type: ['image/jpeg', 'image/png'], limit: 921600, inflate: false }), async (req, res) => {
      const { id, position } = req.params;
      const bytes = req.body;
      const mediaType = req.is('image/png') ? 'image/png' : 'image/jpeg';
      if (!/^[A-Za-z0-9_-]{8,100}$/.test(id) || !/^[1-4]$/.test(position)
        || !Buffer.isBuffer(bytes) || bytes.length < 10
        || (mediaType === 'image/png'
          ? bytes.length < 33 || !bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))
          : bytes.readUInt16BE(0) !== 0xffd8 || bytes.readUInt16BE(bytes.length - 2) !== 0xffd9)) {
        return res.status(400).json({ error: 'invalid_report_photo' });
      }
      // Slots are immutable. A lost acknowledgement can safely replay the same photo.
      const { rows } = await pool.query(`
        INSERT INTO mobile_report_photo (report_id, position, media_type, image_bytes)
        SELECT id, $2, $3, $4 FROM mobile_field_reports m
        WHERE id = $1 AND recorder_sub = $5 AND photo_count >= $2 AND payload->'consent' = 'true'::jsonb
          AND NOT EXISTS (SELECT 1 FROM field_entry e WHERE e.mobile_report_id = m.id AND
            (e.deleted_at IS NOT NULL OR EXISTS (SELECT 1 FROM entry_person_consent c
              WHERE c.field_entry_id = e.field_entry_id AND c.withdrawn_at IS NOT NULL)))
        ON CONFLICT (report_id, position) DO UPDATE SET position = excluded.position
          WHERE mobile_report_photo.image_bytes = excluded.image_bytes
        RETURNING position
      `, [id, Number(position), mediaType, bytes, getVerifiedStaff(res).staffId]);
      if (!rows.length) return res.status(409).json({ error: 'photo_slot_unavailable' });
      return res.json({ position: rows[0].position });
    });
  router.post('/reports', verifyStaff, requireStaffRoles('editor', 'admin'), async (req, res) => {
    const actor = getVerifiedStaff(res).staffId;
    if ((requireOwner || req.body?.payload?.schemaVersion === reportSchemaVersion || req.body?.ownerId)
      && req.body?.ownerId !== actor) return res.status(403).json({ error: 'report_owner_mismatch' });
    const report = normalizeReport(req.body);
    if (report.error) return res.status(400).json({ error: report.error });

    let client;
    try {
      client = await pool.connect();
      await client.query('BEGIN');
      const inserted = await client.query(
        `INSERT INTO mobile_field_reports
          (id, recorder_sub, client_created_at, project, community, visit_date, pillar, entry_type, payload, photo_count, expects_photo_upload)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11)
         ON CONFLICT (id) DO NOTHING
         RETURNING id, received_at, review_status`,
        [report.id, actor, report.createdAt, report.project, report.community, report.visitDate, report.pillar, report.entryType, JSON.stringify(report.payload), report.photoCount, report.photoCount > 0 && req.body.photoSync === true],
      );

      if (inserted.rowCount) {
        await writeAudit(client, report.id, actor, 'report_created');
        await client.query('COMMIT');
        return res.status(201).json({ report: inserted.rows[0], duplicate: false });
      }

      const existing = await client.query(
        `SELECT id, recorder_sub, client_created_at, project, community, visit_date::text AS visit_date, pillar, entry_type,
           payload - 'staffReview' - 'photoUploadStatus' AS payload, photo_count, received_at, review_status,
           ARRAY(SELECT position FROM mobile_report_photo WHERE report_id = $1 ORDER BY position) AS uploaded
         FROM mobile_field_reports WHERE id = $1 FOR SHARE`,
        [report.id],
      );
      const row = existing.rows[0];
      const sameContent = row?.recorder_sub === actor
        && new Date(row.client_created_at).toISOString() === report.createdAt
        && row.project === report.project
        && row.community === report.community
        && row.visit_date === report.visitDate
        && row.pillar === report.pillar
        && row.entry_type === report.entryType
        && Number(row.photo_count) === report.photoCount
        && isDeepStrictEqual(row.payload, report.payload);
      if (!sameContent) {
        let conflictId = null;
        let conflictRecorded = false;
        try {
          await client.query('SAVEPOINT sp_mobile_conflict');
          const insertedConflict = await client.query(
            `INSERT INTO mobile_field_report_conflict
              (report_id, incoming_recorder_sub, incoming_client_created_at, incoming_project, incoming_community,
               incoming_visit_date, incoming_pillar, incoming_entry_type, incoming_payload, incoming_photo_count)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10)
             RETURNING conflict_id`,
            [report.id, actor, report.createdAt, report.project, report.community, report.visitDate, report.pillar, report.entryType, JSON.stringify(report.payload), report.photoCount],
          );
          conflictId = insertedConflict?.rows?.[0]?.conflict_id ?? null;
          if (conflictId !== null) {
            await writeAudit(client, report.id, actor, 'report_conflict_recorded');
            conflictRecorded = true;
          }
          await client.query('RELEASE SAVEPOINT sp_mobile_conflict');
        } catch (conflictError) {
          await client.query('ROLLBACK TO SAVEPOINT sp_mobile_conflict').catch(() => {});
          if (conflictError?.code && !['42P01', '23514'].includes(conflictError.code)) {
            throw conflictError;
          }
        }
        if (conflictRecorded) {
          await client.query('COMMIT');
        } else {
          await client.query('ROLLBACK');
        }
        return res.status(409).json({ error: 'report_id_conflict', conflictRecorded, conflictId });
      }

      await writeAudit(client, report.id, actor, 'report_sync_replayed');
      await client.query('COMMIT');
      return res.status(200).json({ report: { id: row.id, received_at: row.received_at, review_status: row.review_status, uploaded: row.uploaded }, duplicate: true });
    } catch (error) {
      if (client) await client.query('ROLLBACK').catch(() => {});
      console.error('Field report save failed:', error.code || error.name || 'unknown_error');
      return res.status(503).json({ error: 'report_save_unavailable' });
    } finally {
      client?.release();
    }
  });
  return router;
}
