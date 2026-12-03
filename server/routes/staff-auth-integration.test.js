import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApp } from '../index.js';

test('opt-in M11 flow issues a role-bound session and rejects anonymous or wrong-role writes', async (t) => {
  const state = 'a'.repeat(43);
  const sessionToken = 'b'.repeat(43);
  const origin = 'https://intex.3-08.is404.net';
  let sessionActive = false;
  let accessRole = 'viewer';
  let oauthConsumed = false;
  let invitedBy;
  const pool = { async query(sql, values) {
    if (sql.includes('FROM staff_user WHERE auth_subject')) {
      assert.deepEqual(values, ['staff-1']);
      return { rows: [{ access_role: accessRole }] };
    }
    if (sql.includes('SELECT count(*)::integer AS pending')) return { rows: [{ pending: 0 }] };
    if (sql.includes('FROM field_entry e')) return { rows: [] };
    throw new Error(`Unexpected query: ${sql}`);
  } };
  const sessionStore = {
    issue: async () => { sessionActive = true; return sessionToken; },
    verify: async (token) => sessionActive && token === sessionToken
      ? { subject: 'staff-1', sessionActive: true, mfaComplete: true } : null,
    revoke: async () => { sessionActive = false; return true; },
  };
  const app = createApp({
    staffAuth: {
      pool, sessionStore, origin, csrfSecret: 's'.repeat(32),
      oauthStore: {
        start: async () => ({ state, nonce: 'nonce', challenge: 'challenge' }),
        consume: async () => {
          if (oauthConsumed) return null;
          oauthConsumed = true;
          return { verifier: 'verifier', nonce: 'nonce' };
        },
      },
      loginLimiter: { consume: async () => ({ allowed: true, retryAfterMs: 0 }) },
      provider: {
        authorizeUrl: () => 'https://example.auth.us-west-2.amazoncognito.com/login',
        logoutUrl: () => 'https://example.auth.us-west-2.amazoncognito.com/logout',
        exchangeAndVerify: async () => ({ subject: 'staff-1', sessionActive: true, mfaComplete: true }),
      },
    },
    fieldReview: { pool },
    staffInvites: { pool, invite: async input => {
      invitedBy = input.actorId;
      return { email: input.email, name: input.name, role: input.role };
    } },
  });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  assert.equal((await fetch(base + '/api/admin/reports')).status, 401);
  const login = await fetch(base + '/api/auth/login', { redirect: 'manual' });
  assert.equal(login.status, 302);
  const callback = await fetch(base + `/api/auth/callback?code=code&state=${state}`, {
    redirect: 'manual', headers: { cookie: `__Host-intex_oauth=${state}` },
  });
  assert.equal(callback.status, 303);
  assert.match(callback.headers.get('set-cookie'), /__Host-intex_staff=/u);
  const cookie = `__Host-intex_staff=${sessionToken}`;
  const status = await fetch(base + '/api/staff/session', { headers: { cookie } });
  assert.equal(status.status, 200);
  const { role, csrfToken } = await status.json();
  assert.equal(role, 'viewer');
  assert.equal((await fetch(base + '/api/admin/reports', { headers: { cookie } })).status, 200);
  const headers = { cookie, origin, 'x-csrf-token': csrfToken, 'content-type': 'application/json' };
  const inviteBody = JSON.stringify({ email: 'new@example.org', name: 'New', role: 'admin', actorId: 'forged' });
  assert.equal((await fetch(base + '/api/admin/staff', { method: 'POST',
    headers: { origin, 'content-type': 'application/json' }, body: inviteBody })).status, 401);
  assert.equal((await fetch(base + '/api/admin/staff', { method: 'POST',
    headers, body: inviteBody })).status, 403);
  assert.equal((await fetch(base + '/api/admin/reports', {
    method: 'POST', headers, body: '{}',
  })).status, 403);
  accessRole = 'admin';
  assert.equal((await fetch(base + '/api/admin/staff', { method: 'POST',
    headers: { ...headers, 'x-csrf-token': 'invalid' }, body: inviteBody })).status, 401);
  assert.equal((await fetch(base + '/api/admin/staff', { method: 'POST',
    headers, body: inviteBody })).status, 201);
  assert.equal(invitedBy, 'staff-1');
  assert.equal((await fetch(base + '/api/admin/reports', {
    method: 'POST', headers, body: '{}',
  })).status, 400); // Role passed; report validation still rejects invalid input.
  assert.equal((await fetch(base + '/api/staff/logout', { method: 'POST', headers })).status, 204);
  const hostedLogout = await fetch(base + '/api/auth/logout', { redirect: 'manual' });
  assert.equal(hostedLogout.status, 302);
  assert.equal(hostedLogout.headers.get('location'), 'https://example.auth.us-west-2.amazoncognito.com/logout');
  assert.equal((await fetch(base + '/api/admin/reports', { headers: { cookie } })).status, 401);
});
