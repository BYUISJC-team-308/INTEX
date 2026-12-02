import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import express from 'express';
import { createStaffLoginRouter } from './staff-login.js';

test('login redirects with state; callback consumes it before issuing a session', async (t) => {
  const state = 'a'.repeat(43);
  let consumed = false;
  let verified = true;
  let issued = 0;
  let starts = 0;
  let limited = false;
  let limiterDown = false;
  const oauthStore = {
    start: async () => { starts += 1; return { state, nonce: 'nonce', challenge: 'challenge' }; },
    consume: async (value) => {
      assert.equal(value, state);
      if (consumed) return null;
      consumed = true;
      return { verifier: 'verifier', nonce: 'nonce' };
    },
  };
  const provider = {
    authorizeUrl: ({ state: value }) => `https://example.auth.us-west-2.amazoncognito.com/authorize?state=${value}`,
    logoutUrl: () => 'https://example.auth.us-west-2.amazoncognito.com/logout',
    exchangeAndVerify: async (code, verifier, nonce) => {
      assert.deepEqual([code, verifier, nonce], ['code', 'verifier', 'nonce']);
      if (!verified) throw new Error('MFA missing');
      return { subject: 'staff-1', sessionActive: true, mfaComplete: true };
    },
  };
  const sessionStore = { issue: async () => { issued += 1; return 'b'.repeat(43); } };
  const app = express();
  app.use('/api/auth', createStaffLoginRouter({ oauthStore, provider, sessionStore,
    loginLimiter: { consume: async () => {
      if (limiterDown) throw new Error('store down');
      return limited ? { allowed: false, retryAfterMs: 2_000 }
        : { allowed: true, retryAfterMs: 0 };
    } } }));
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}/api/auth`;
  const login = await fetch(base + '/login', { redirect: 'manual' });
  assert.equal(login.status, 302);
  assert.match(login.headers.get('location'), /state=/u);
  assert.match(login.headers.get('set-cookie'), /SameSite=Lax/u);
  const logout = await fetch(base + '/logout', { redirect: 'manual' });
  assert.equal(logout.status, 302);
  assert.equal(logout.headers.get('location'), provider.logoutUrl());
  limited = true;
  const blocked = await fetch(base + '/login', { redirect: 'manual' });
  assert.equal(blocked.status, 429);
  assert.equal(blocked.headers.get('retry-after'), '2');
  assert.equal(starts, 1);
  limiterDown = true;
  assert.equal((await fetch(base + '/login', { redirect: 'manual' })).status, 503);
  assert.equal(starts, 1);
  const cookie = `__Host-intex_oauth=${state}`;
  assert.equal((await fetch(base + `/callback?code=code&state=${state}`)).status, 401);
  const success = await fetch(base + `/callback?code=code&state=${state}`, {
    redirect: 'manual', headers: { cookie },
  });
  assert.equal(success.status, 303);
  assert.equal(success.headers.get('location'), '/admin');
  assert.match(success.headers.get('set-cookie'), /__Host-intex_staff=/u);
  assert.equal(issued, 1);
  assert.equal((await fetch(base + `/callback?code=code&state=${state}`,
    { headers: { cookie } })).status, 401);
  assert.equal(issued, 1);
  consumed = false;
  verified = false;
  assert.equal((await fetch(base + `/callback?code=code&state=${state}`,
    { headers: { cookie } })).status, 401);
  assert.equal(issued, 1);
});
