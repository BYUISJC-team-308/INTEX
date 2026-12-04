import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import { createApp } from '../index.js';
import { createMobileStaffVerifier } from '../lib/mobile-staff.js';
import { setVerifiedStaff } from '../lib/staff-access.js';

test('mobile sync denies unverified staff and deduplicates an authenticated replay', async t => {
  let saved;
  let audit = [];
  const pool = {
    query: async (_sql, [sub]) => ({ rows: [{ access_role: sub === 'viewer' ? 'viewer' : 'editor' }] }),
    connect: async () => ({
      release() {},
      async query(sql, params) {
        if (/^INSERT INTO mobile_field_reports/u.test(sql)) {
          if (saved) return { rowCount: 0 };
          const [id, recorder_sub, client_created_at, project, community, visit_date, pillar, entry_type, payload, photo_count] = params;
          saved = { id, recorder_sub, client_created_at, project, community, visit_date, pillar, entry_type,
            payload: JSON.parse(payload), photo_count, review_status: 'pending' };
          return { rowCount: 1, rows: [{ id, review_status: 'pending' }] };
        }
        if (/^SELECT id/u.test(sql)) return { rows: [saved] };
        if (/^INSERT INTO mobile_field_report_audit/u.test(sql)) audit.push(params);
      },
    }),
  };
  const verifyIdentity = createMobileStaffVerifier({
    userPoolId: 'us-west-2_example',
    clientId: 'mobileClient',
    accessVerifier: { verify: async token => {
      if (token === 'invalid') throw new Error('invalid');
      return { sub: token, scope: 'openid aws.cognito.signin.user.admin',
        amr: token === 'password-only' ? ['pwd'] : ['pwd', 'email_otp', 'mfa'],
        'cognito:groups': token === 'editor-without-field-group' ? ['other-staff'] : ['field-staff'] };
    } },
    getUser: async token => ({
      UserAttributes: [{ Name: 'sub', Value: token }],
      UserMFASettingList: token === 'no-mfa' ? []
        : token === 'authenticator-only' ? ['SOFTWARE_TOKEN_MFA'] : ['EMAIL_OTP'],
    }),
  });
  const server = createApp({ mobileReports: { pool, verifyIdentity } }).listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const report = { id: 'test-report-1', project: 'QA', community: 'Demo', visitDate: '2026-12-02',
    pillar: 'Education', entryType: 'Visit', createdAt: 1796230000000, payload: {}, photoCount: 0 };
  async function send(token, body = report) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    const result = await fetch('http://127.0.0.1:' + server.address().port + '/api/field/reports',
      { method: 'POST', headers, body: JSON.stringify(body) });
    return { status: result.status, body: await result.json() };
  }

  for (const token of [null, 'invalid', 'no-mfa', 'password-only', 'authenticator-only', 'editor-without-field-group']) {
    assert.equal((await send(token)).status, 401);
  }
  assert.equal((await send('viewer')).status, 403);
  assert.equal(saved, undefined);
  assert.equal((await send('editor', { ...report, visitDate: '2026-02-30' })).status, 400);
  assert.equal((await send('editor')).status, 201);
  const replay = await send('editor');
  assert.equal(replay.status, 200);
  assert.equal(replay.body.duplicate, true);
  assert.equal((await send('another-editor')).status, 409);
  assert.equal((await send('editor', { ...report, project: 'Different' })).status, 409);
  assert.deepEqual(audit.map(event => event[2]), ['report_created', 'report_sync_replayed']);
});

test('S11 records offline edit conflicts and lets admins choose a version', async t => {
  const reports = new Map();
  const conflicts = [];
  const mobileAudit = [];
  const staffAudit = [];
  const pool = {
    query: async (sql, params) => {
      if (/FROM staff_user/u.test(sql)) {
        const sub = params[0];
        const role = sub === 'admin' ? 'admin' : sub === 'viewer' ? 'viewer' : 'editor';
        return { rows: [{ access_role: role, staff_user_id: sub === 'admin' ? 1 : 2 }] };
      }
      if (/FROM mobile_field_report_conflict c/u.test(sql)) {
        return {
          rows: conflicts
            .filter(c => c.status === 'open')
            .map(c => {
              const m = reports.get(c.report_id);
              return {
                conflictId: c.conflict_id,
                reportId: c.report_id,
                receivedAt: c.received_at,
                existingProject: m.project,
                existingCommunity: m.community,
                existingVisitDate: m.visit_date,
                existingPillar: m.pillar,
                existingEntryType: m.entry_type,
                existingPhotoCount: m.photo_count,
                existingNotes: m.payload.notes ?? '',
                existingPeopleServed: m.payload.peopleServed ?? '',
                existingEmployees: m.payload.employees ?? '',
                existingHours: m.payload.hours ?? '',
                existingRevenue: m.payload.revenue ?? '',
                existingStatus: m.review_status,
                incomingProject: c.incoming_project,
                incomingCommunity: c.incoming_community,
                incomingVisitDate: c.incoming_visit_date,
                incomingPillar: c.incoming_pillar,
                incomingEntryType: c.incoming_entry_type,
                incomingPhotoCount: c.incoming_photo_count,
                incomingNotes: c.incoming_payload.notes ?? '',
                incomingPeopleServed: c.incoming_payload.peopleServed ?? '',
                incomingEmployees: c.incoming_payload.employees ?? '',
                incomingHours: c.incoming_payload.hours ?? '',
                incomingRevenue: c.incoming_payload.revenue ?? '',
              };
            }),
        };
      }
      return { rows: [] };
    },
    connect: async () => ({
      release() {},
      async query(sql, params = []) {
        if (/^(?:BEGIN|COMMIT|ROLLBACK|SAVEPOINT|RELEASE SAVEPOINT|ROLLBACK TO SAVEPOINT)/u.test(sql)) return { rows: [] };
        if (/^INSERT INTO mobile_field_reports/u.test(sql)) {
          const [id, recorder_sub, client_created_at, project, community, visit_date, pillar, entry_type, payload, photo_count] = params;
          if (reports.has(id)) return { rowCount: 0, rows: [] };
          reports.set(id, {
            id, recorder_sub, client_created_at, project, community, visit_date, pillar, entry_type,
            payload: JSON.parse(payload), photo_count, review_status: 'pending', received_at: '2026-12-03T00:00:00Z',
          });
          return { rowCount: 1, rows: [{ id, review_status: 'pending' }] };
        }
        if (/FROM mobile_field_reports WHERE id = \$1 FOR SHARE/u.test(sql)) {
          const row = reports.get(params[0]);
          return { rows: row ? [row] : [] };
        }
        if (/INSERT INTO mobile_field_report_conflict/u.test(sql)) {
          const conflict = {
            conflict_id: conflicts.length + 1,
            report_id: params[0],
            incoming_recorder_sub: params[1],
            incoming_client_created_at: params[2],
            incoming_project: params[3],
            incoming_community: params[4],
            incoming_visit_date: params[5],
            incoming_pillar: params[6],
            incoming_entry_type: params[7],
            incoming_payload: JSON.parse(params[8]),
            incoming_photo_count: params[9],
            received_at: '2026-12-03T01:00:00Z',
            status: 'open',
          };
          conflicts.push(conflict);
          return { rows: [{ conflict_id: conflict.conflict_id }] };
        }
        if (/INSERT INTO mobile_field_report_audit/u.test(sql)) {
          mobileAudit.push(params);
          return { rowCount: 1 };
        }
        if (/FROM mobile_field_report_conflict WHERE conflict_id = \$1 FOR UPDATE/u.test(sql)) {
          const found = conflicts.find(c => c.conflict_id === params[0]);
          return { rows: found ? [found] : [] };
        }
        if (/SELECT id, review_status FROM mobile_field_reports WHERE id = \$1 FOR UPDATE/u.test(sql)) {
          const row = reports.get(params[0]);
          return { rows: row ? [{ id: row.id, review_status: row.review_status }] : [] };
        }
        if (/SELECT field_entry_id FROM field_entry WHERE mobile_report_id = \$1/u.test(sql)) {
          return { rows: [] };
        }
        if (/UPDATE mobile_field_reports/u.test(sql)) {
          const row = reports.get(params[0]);
          Object.assign(row, {
            client_created_at: params[1],
            project: params[2],
            community: params[3],
            visit_date: params[4],
            pillar: params[5],
            entry_type: params[6],
            payload: JSON.parse(params[7]),
            photo_count: params[8],
          });
          return { rowCount: 1 };
        }
        if (/UPDATE mobile_field_report_conflict/u.test(sql)) {
          const found = conflicts.find(c => c.conflict_id === params[0]);
          found.status = params[1];
          return { rowCount: 1 };
        }
        if (/INSERT INTO staff_audit_event/u.test(sql)) {
          staffAudit.push(params);
          return { rowCount: 1, rows: [{ audit_event_id: staffAudit.length }] };
        }
        return { rows: [] };
      },
    }),
  };

  const verifyMobile = createMobileStaffVerifier({
    userPoolId: 'us-west-2_example',
    clientId: 'mobileClient',
    accessVerifier: {
      verify: async token => ({
        sub: token,
        scope: 'openid aws.cognito.signin.user.admin',
        amr: ['pwd', 'email_otp', 'mfa'],
        'cognito:groups': ['field-staff'],
      }),
    },
    getUser: async token => ({
      UserAttributes: [{ Name: 'sub', Value: token }],
      UserMFASettingList: ['EMAIL_OTP'],
    }),
  });

  const verifyAdmin = async (req, res, next) => {
    const role = req.headers['x-test-role'] || 'admin';
    setVerifiedStaff(res, {
      staffId: role === 'admin' ? '1' : '2',
      role,
      sessionActive: true,
      mfaComplete: true,
    });
    next();
  };

  const server = createApp({
    mobileReports: { pool, verifyIdentity: verifyMobile },
    fieldReview: { pool, verifyStaff: verifyAdmin, mobilePool: pool },
  }).listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;

  const baseReport = {
    id: 's11-conflict-1',
    project: 'Wash Tank A',
    community: 'Honiara',
    visitDate: '2026-12-03',
    pillar: 'Education',
    entryType: 'Visit',
    createdAt: 1796230000000,
    payload: { notes: 'Initial offline note', peopleServed: '12' },
    photoCount: 0,
  };

  const first = await fetch(`${base}/api/field/reports`, {
    method: 'POST',
    headers: { Authorization: 'Bearer editor', 'Content-Type': 'application/json' },
    body: JSON.stringify(baseReport),
  });
  assert.equal(first.status, 201);

  const conflictRes = await fetch(`${base}/api/field/reports`, {
    method: 'POST',
    headers: { Authorization: 'Bearer another-editor', 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...baseReport, project: 'Wash Tank B', payload: { notes: 'Updated offline note', peopleServed: '18' } }),
  });
  assert.equal(conflictRes.status, 409);
  const conflictBody = await conflictRes.json();
  assert.equal(conflictBody.error, 'report_id_conflict');
  assert.equal(conflictBody.conflictRecorded, true);
  assert.equal(conflictBody.conflictId, 1);
  assert.equal(mobileAudit.at(-1)[2], 'report_conflict_recorded');

  const listRes = await fetch(`${base}/api/admin/reports/mobile/conflicts`, {
    headers: { 'x-test-role': 'editor' },
  });
  assert.equal(listRes.status, 200);
  const listBody = await listRes.json();
  assert.equal(listBody.conflicts.length, 1);
  assert.equal(listBody.conflicts[0].existingProject, 'Wash Tank A');
  assert.equal(listBody.conflicts[0].incomingProject, 'Wash Tank B');

  const editorDenied = await fetch(`${base}/api/admin/reports/mobile/conflicts/1/resolve`, {
    method: 'POST',
    headers: { 'x-test-role': 'editor', 'Content-Type': 'application/json' },
    body: JSON.stringify({ choice: 'use_incoming' }),
  });
  assert.equal(editorDenied.status, 403);

  const resolved = await fetch(`${base}/api/admin/reports/mobile/conflicts/1/resolve`, {
    method: 'POST',
    headers: { 'x-test-role': 'admin', 'Content-Type': 'application/json' },
    body: JSON.stringify({ choice: 'use_incoming' }),
  });
  assert.equal(resolved.status, 200);
  const resolvedBody = await resolved.json();
  assert.equal(resolvedBody.status, 'resolved_incoming');
  assert.equal(reports.get('s11-conflict-1').project, 'Wash Tank B');
  assert.equal(reports.get('s11-conflict-1').payload.notes, 'Updated offline note');
  assert.equal(staffAudit.length, 1);

  const replayResolve = await fetch(`${base}/api/admin/reports/mobile/conflicts/1/resolve`, {
    method: 'POST',
    headers: { 'x-test-role': 'admin', 'Content-Type': 'application/json' },
    body: JSON.stringify({ choice: 'keep_existing' }),
  });
  assert.equal(replayResolve.status, 409);
});
