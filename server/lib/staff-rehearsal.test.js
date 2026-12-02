import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { createApp } from '../index.js';
import { authenticatorCode, authenticatorSecret, createStaffRehearsal } from './staff-rehearsal.js';

test('rehearsal authenticator matches the RFC 6238 SHA-1 test vector', () => {
  const secret = Buffer.from('12345678901234567890');
  assert.equal(authenticatorSecret(secret), 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
  assert.equal(authenticatorCode(secret, Math.floor(59 / 30)), '287082');
});

test('rehearsal sessions require both factors, expire and enforce server roles across protected routes', async (t) => {
  const server = createServer().listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  const account = (role) => ({
    email: role + '@example.test', password: 'isolated test password ' + role,
    secret: Buffer.from(role.repeat(10)).subarray(0, 20), role, staffId: 'rehearsal-' + role,
  });
  const editor = account('editor');
  const admin = account('admin');
  let clock = Date.UTC(2026, 11, 1, 21);
  const { router, verifyStaff } = await createStaffRehearsal({
    origin, accounts: [editor, admin], now: () => clock,
  });
  const pool = {
    async query() { return { rows: [{ pending: 1, approved: 0 }], rowCount: 1 }; },
  };
  server.on('request', createApp({
    staffRehearsal: router, fieldReview: { pool, verifyStaff },
    crm: { pool, verifyStaff }, university: { pool, verifyStaff },
  }));
  let cookie = '';
  const send = (path, method = 'GET', body, extra = {}) => fetch(origin + '/api' + path, {
    method, headers: { Cookie: cookie, Origin: origin, 'Content-Type': 'application/json', ...extra },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const saveCookie = (response) => {
    const value = response.headers.get('set-cookie');
    assert.match(value, /HttpOnly/i);
    assert.match(value, /SameSite=Strict/i);
    cookie = value.split(';', 1)[0];
  };
  const signIn = (user) => send('/staff-auth/sign-in', 'POST', { email: user.email, password: user.password });
  const codeFor = (user) => authenticatorCode(user.secret, Math.floor(clock / 30_000));
  const verify = (code) => send('/staff-auth/verify-code', 'POST', { code });
  const metric = '/admin/reports/metrics';
  const publish = '/admin/university/problems/1/status';
  assert.equal((await send(metric)).status, 401);
  assert.equal((await send('/staff-auth/sign-in', 'POST', editor, { Origin: 'https://example.test' })).status, 403);
  assert.equal((await signIn({ ...editor, password: 'wrong' })).status, 401);
  saveCookie(await signIn(editor));
  const pending = cookie;
  assert.equal((await send(metric)).status, 401);
  assert.equal((await verify(codeFor(admin))).status, 401);
  const editorCode = codeFor(editor);
  saveCookie(await verify(editorCode));
  assert.notEqual(cookie, pending);
  assert.equal((await send(metric, 'GET', undefined, { Cookie: pending })).status, 401);
  assert.deepEqual(await send(metric).then((response) => response.json()), { pending: 1, approved: 0 });
  assert.equal((await send(publish, 'PATCH', { status: 'open', role: 'admin' })).status, 403);
  assert.equal((await send('/admin/crm/export', 'POST', {})).status, 403);
  const oldEditorCookie = cookie;
  assert.equal((await send('/staff-auth/sign-out', 'POST', {})).status, 204);
  assert.equal((await send(metric, 'GET', undefined, { Cookie: oldEditorCookie })).status, 401);
  saveCookie(await signIn(editor));
  assert.equal((await verify(editorCode)).status, 401);
  clock += 181_000;
  assert.equal((await verify(codeFor(editor))).status, 401);
  saveCookie(await signIn(admin));
  saveCookie(await verify(codeFor(admin)));
  const session = await send('/staff-auth/session').then((response) => response.json());
  assert.deepEqual(session.account, { email: admin.email, role: 'admin' });
  assert.equal((await send(publish, 'PATCH', { status: 'open' }, { Origin: 'https://example.test' })).status, 403);
  assert.equal((await send(publish, 'PATCH', { status: 'open' })).status, 200);
  clock += 30 * 60_000;
  assert.equal((await send(metric)).status, 401);
});
