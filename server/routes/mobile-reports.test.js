import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import { createApp } from '../index.js';
import { createMobileStaffVerifier } from '../lib/mobile-staff.js';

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
