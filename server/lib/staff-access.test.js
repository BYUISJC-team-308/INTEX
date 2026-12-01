import assert from 'node:assert/strict';
import { test } from 'node:test';
import express from 'express';
import { requireStaffRoles, setVerifiedStaff } from './staff-access.js';

async function withApp(verifiedPrincipal, run) {
  const app = express();
  if (verifiedPrincipal) app.use((_req, res, next) => {
    setVerifiedStaff(res, verifiedPrincipal);
    next();
  });
  app.get('/staff/read', requireStaffRoles('admin', 'editor', 'viewer'), (_req, res) => res.json({ ok: true }));
  app.post('/staff/edit', requireStaffRoles('admin', 'editor'), (_req, res) => res.json({ ok: true }));
  app.get('/staff/export', requireStaffRoles('admin'), (_req, res) => res.json({ ok: true }));
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    await run(`http://127.0.0.1:${server.address().port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

const verified = (role) => ({ staffId: 'staff-1', role, sessionActive: true, mfaComplete: true });

test('anonymous requests and forged role headers cannot pass a protected route', async () => {
  await withApp(null, async (base) => {
    const response = await fetch(base + '/staff/read', { headers: { 'x-staff-role': 'admin' } });
    assert.equal(response.status, 401);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await response.json(), { error: 'authentication_required' });
  });
});

test('a server adapter cannot attach a missing, expired, or MFA-incomplete principal', () => {
  const res = {};
  for (const principal of [null, { ...verified('admin'), sessionActive: false },
    { ...verified('editor'), mfaComplete: false }, { ...verified('admin'), staffId: '' },
    { ...verified('owner'), role: 'owner' }]) {
    assert.throws(() => setVerifiedStaff(res, principal), TypeError);
  }
});

test('a failed re-verification removes any prior principal', () => {
  const res = {
    set() { return this; },
    status(code) { this.code = code; return this; },
    json(body) { this.body = body; return this; },
  };
  setVerifiedStaff(res, verified('admin'));
  assert.throws(() => setVerifiedStaff(res, { ...verified('admin'), sessionActive: false }), TypeError);
  requireStaffRoles('admin')(null, res, () => assert.fail('expired session passed'));
  assert.equal(res.code, 401);
  assert.deepEqual(res.body, { error: 'authentication_required' });
});

test('verified viewer can read but cannot edit or export', async () => {
  await withApp(verified('viewer'), async (base) => {
    const read = await fetch(base + '/staff/read');
    assert.equal(read.status, 200);
    assert.equal(read.headers.get('cache-control'), 'no-store');
    const edit = await fetch(base + '/staff/edit', { method: 'POST' });
    assert.equal(edit.status, 403);
    assert.deepEqual(await edit.json(), { error: 'forbidden' });
    const exportResponse = await fetch(base + '/staff/export');
    assert.equal(exportResponse.status, 403);
  });
});

test('verified editor can edit but only admin can export', async () => {
  await withApp(verified('editor'), async (base) => {
    assert.equal((await fetch(base + '/staff/edit', { method: 'POST' })).status, 200);
    assert.equal((await fetch(base + '/staff/export')).status, 403);
  });
  await withApp(verified('admin'), async (base) => {
    assert.equal((await fetch(base + '/staff/export')).status, 200);
  });
});

test('protected routes cannot be created with an empty or unknown role list', () => {
  assert.throws(() => requireStaffRoles(), TypeError);
  assert.throws(() => requireStaffRoles('admin', 'superuser'), TypeError);
});
