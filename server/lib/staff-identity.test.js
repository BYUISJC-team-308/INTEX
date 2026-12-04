import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import express from 'express';
import { createStaffIdentityAdapter } from './staff-identity.js';
import { getVerifiedStaff, requireStaffRoles } from './staff-access.js';

test('staff roles come from the database and a verified MFA session', async (t) => {
  let identity = { subject: 'person-1', sessionActive: true, mfaComplete: true };
  let accessRole = null;
  let isSuperAdmin = false;
  const pool = { async query(sql, values) {
    assert.match(sql, /WHERE auth_subject = \$1/u);
    assert.deepEqual(values, ['person-1']);
    return { rows: [{ access_role: accessRole, is_super_admin: isSuperAdmin }] };
  } };
  const app = express();
  app.use(createStaffIdentityAdapter(pool, async () => identity));
  app.get('/read', requireStaffRoles('admin', 'editor', 'viewer'), (_req, res) => res.json({ ok: true }));
  app.post('/edit', requireStaffRoles('admin', 'editor'), (_req, res) => res.json({ ok: true }));
  app.post('/resolve', requireStaffRoles('admin'), (_req, res) => {
    const { role, isSuperAdmin } = getVerifiedStaff(res);
    res.json({ role, isSuperAdmin });
  });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const get = () => fetch(base + '/read', { headers: { 'x-staff-role': 'admin' } });
  assert.equal((await get()).status, 403); // Existing job title grants nothing.
  accessRole = 'viewer';
  assert.equal((await get()).status, 200);
  assert.equal((await fetch(base + '/edit', { method: 'POST' })).status, 403);
  accessRole = 'editor';
  assert.equal((await fetch(base + '/edit', { method: 'POST' })).status, 200);
  const resolve = () => fetch(base + '/resolve', { method: 'POST', headers: { 'x-super-admin': 'true' } });
  assert.equal((await resolve()).status, 403);
  isSuperAdmin = true;
  const allowed = await resolve();
  assert.equal(allowed.status, 200);
  assert.deepEqual(await allowed.json(), { role: 'admin', isSuperAdmin: true });
  identity = { ...identity, mfaComplete: false };
  assert.equal((await resolve()).status, 401);
  assert.equal((await get()).status, 401);
  identity = { ...identity, sessionActive: false };
  assert.equal((await get()).status, 401);
  identity = null;
  assert.equal((await get()).status, 401);
});

test('identity or database failures keep staff routes closed', async (t) => {
  const app = express();
  app.use(createStaffIdentityAdapter({ query: async () => { throw new Error('store down'); } },
    async () => ({ subject: 'person-1', sessionActive: true, mfaComplete: true })));
  app.get('/', requireStaffRoles('admin'), (_req, res) => res.json({ ok: true }));
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const response = await fetch(`http://127.0.0.1:${server.address().port}/`);
  assert.equal(response.status, 503);
  assert.equal(response.headers.get('cache-control'), 'no-store');
});
