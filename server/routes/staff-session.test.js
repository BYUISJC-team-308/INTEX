import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import express from 'express';
import { createStaffSessionRouter } from './staff-session.js';

test('session status returns CSRF token and logout revokes the same session', async (t) => {
  const token = 'd'.repeat(43);
  const origin = 'https://intex.3-08.is404.net';
  let active = true;
  const store = {
    verify: async (value) => active && value === token
      ? { subject: 'staff-1', sessionActive: true, mfaComplete: true } : null,
    revoke: async (value) => { assert.equal(value, token); active = false; return true; },
  };
  const pool = { query: async (_sql, values) => {
    assert.deepEqual(values, ['staff-1']);
    return { rows: [{ access_role: 'viewer' }] };
  } };
  const app = express();
  app.use('/api/staff', createStaffSessionRouter({ pool, store, origin, csrfSecret: 's'.repeat(32) }));
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}/api/staff`;
  const cookie = `__Host-intex_staff=${token}`;
  assert.equal((await fetch(base + '/session')).status, 401);
  const session = await fetch(base + '/session', { headers: { cookie } });
  assert.equal(session.status, 200);
  assert.equal(session.headers.get('cache-control'), 'no-store');
  const { role, csrfToken } = await session.json();
  assert.equal(role, 'viewer');
  assert.equal(csrfToken.length, 43);
  assert.equal((await fetch(base + '/logout', { method: 'POST', headers: { cookie, origin } })).status, 401);
  const logout = await fetch(base + '/logout', {
    method: 'POST', headers: { cookie, origin, 'x-csrf-token': csrfToken },
  });
  assert.equal(logout.status, 204);
  assert.match(logout.headers.get('set-cookie'), /Max-Age=0; Secure; HttpOnly/u);
  assert.equal((await fetch(base + '/session', { headers: { cookie } })).status, 401);
});
