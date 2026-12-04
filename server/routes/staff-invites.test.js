import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import express from 'express';
import { setVerifiedStaff } from '../lib/staff-access.js';
import { createStaffInviteRouter } from './staff-invites.js';

test('only a verified admin can list or invite staff', async t => {
  let calls = 0;
  const app = express();
  app.use(express.json());
  app.use('/api/admin/staff', createStaffInviteRouter({ query: async () => ({ rows: [] }) },
    (req, res, next) => {
      if (req.headers.authorization) setVerifiedStaff(res, { staffId: 'staff-1',
        role: req.headers.authorization === 'ta' ? 'admin' : req.headers.authorization,
        sessionActive: true, mfaComplete: req.headers.authorization !== 'ta',
        temporaryTa: req.headers.authorization === 'ta' });
      next();
    }, async input => { calls++; return { email: input.email, name: input.name, role: input.role }; }));
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise(resolve => server.close(resolve)));
  await once(server, 'listening');
  const url = `http://127.0.0.1:${server.address().port}/api/admin/staff`;
  const body = JSON.stringify({ email: 'new@example.org', name: 'New', role: 'admin' });
  assert.equal((await fetch(url)).status, 401);
  assert.equal((await fetch(url, { method: 'POST', headers: { authorization: 'editor',
    'content-type': 'application/json' }, body })).status, 403);
  assert.equal((await fetch(url, { method: 'POST', headers: { authorization: 'ta',
    'content-type': 'application/json' }, body })).status, 403);
  assert.equal(calls, 0);
  const response = await fetch(url, { method: 'POST', headers: { authorization: 'admin',
    'content-type': 'application/json' }, body });
  assert.equal(response.status, 201);
  assert.equal(calls, 1);
});

test('only a verified admin can remove a staff member and conflict guards return 409', async t => {
  const app = express();
  app.use(express.json());
  app.use('/api/admin/staff', createStaffInviteRouter(
    { query: async () => ({ rows: [] }) },
    (req, res, next) => {
      if (req.headers.authorization) setVerifiedStaff(res, {
        staffId: 'admin-sub-1',
        role: req.headers.authorization,
        sessionActive: true,
        mfaComplete: true,
      });
      next();
    },
    async () => ({}),
    {
      remove: async ({ staffUserId }) => {
        if (staffUserId === 1) return { error: 'cannot_remove_self' };
        if (staffUserId === 99) return { error: 'not_found' };
        return { id: staffUserId, email: 'removed@example.org', name: 'Removed', role: 'editor', cognitoDisabled: true };
      },
    },
  ));
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise(resolve => server.close(resolve)));
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}/api/admin/staff`;

  assert.equal((await fetch(`${base}/2`, { method: 'DELETE' })).status, 401);
  assert.equal((await fetch(`${base}/2`, { method: 'DELETE', headers: { authorization: 'editor' } })).status, 403);
  assert.equal((await fetch(`${base}/1`, { method: 'DELETE', headers: { authorization: 'admin' } })).status, 409);
  assert.equal((await fetch(`${base}/99`, { method: 'DELETE', headers: { authorization: 'admin' } })).status, 404);
  const ok = await fetch(`${base}/2`, { method: 'DELETE', headers: { authorization: 'admin' } });
  assert.equal(ok.status, 200);
  const json = await ok.json();
  assert.equal(json.removed.email, 'removed@example.org');
});

test('only a verified admin can toggle a staff member role', async t => {
  const app = express();
  app.use(express.json());
  app.use('/api/admin/staff', createStaffInviteRouter(
    { query: async () => ({ rows: [] }) },
    (req, res, next) => {
      if (req.headers.authorization) setVerifiedStaff(res, {
        staffId: 'admin-sub-1',
        role: req.headers.authorization,
        sessionActive: true,
        mfaComplete: true,
      });
      next();
    },
    async () => ({}),
    {
      updateRole: async ({ staffUserId, role, actorIsSuperAdmin }) => {
        if (staffUserId === 1) return { error: 'cannot_change_own_role' };
        if (staffUserId === 4 && !actorIsSuperAdmin) return { error: 'super_admin_protected' };
        return { id: staffUserId, email: 'staff@example.org', name: 'Staff', role: role === 'admin' ? 'admin' : 'editor' };
      },
    },
  ));
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise(resolve => server.close(resolve)));
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}/api/admin/staff`;

  assert.equal((await fetch(`${base}/2/role`, { method: 'PATCH',
    headers: { authorization: 'editor', 'content-type': 'application/json' },
    body: JSON.stringify({ role: 'admin' }) })).status, 403);
  assert.equal((await fetch(`${base}/4/role`, { method: 'PATCH',
    headers: { authorization: 'admin', 'content-type': 'application/json' },
    body: JSON.stringify({ role: 'editor' }) })).status, 403);
  assert.equal((await fetch(`${base}/1/role`, { method: 'PATCH',
    headers: { authorization: 'admin', 'content-type': 'application/json' },
    body: JSON.stringify({ role: 'editor' }) })).status, 409);
  const ok = await fetch(`${base}/2/role`, { method: 'PATCH',
    headers: { authorization: 'admin', 'content-type': 'application/json' },
    body: JSON.stringify({ role: 'admin' }) });
  assert.equal(ok.status, 200);
  const json = await ok.json();
  assert.equal(json.member.role, 'admin');
});

test('only a verified admin can edit a team member name, email, and role', async t => {
  const app = express();
  app.use(express.json());
  app.use('/api/admin/staff', createStaffInviteRouter(
    { query: async () => ({ rows: [] }) },
    (req, res, next) => {
      if (req.headers.authorization) setVerifiedStaff(res, {
        staffId: 'admin-sub-1',
        role: req.headers.authorization,
        isSuperAdmin: req.headers['x-super'] === 'true',
        sessionActive: true,
        mfaComplete: true,
      });
      next();
    },
    async () => ({}),
    {
      updateMember: async ({ staffUserId, name, email, role, actorIsSuperAdmin }) => {
        if (staffUserId === 4 && !actorIsSuperAdmin) return { error: 'super_admin_protected' };
        return { id: staffUserId, name, email, role: role === 'admin' ? 'admin' : 'editor', isSuperAdmin: false };
      },
    },
  ));
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise(resolve => server.close(resolve)));
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}/api/admin/staff`;

  assert.equal((await fetch(`${base}/2`, { method: 'PATCH',
    headers: { authorization: 'editor', 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'X', email: 'x@example.org', role: 'admin' }) })).status, 403);
  assert.equal((await fetch(`${base}/4`, { method: 'PATCH',
    headers: { authorization: 'admin', 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'X', email: 'x@example.org', role: 'editor' }) })).status, 403);
  const ok = await fetch(`${base}/4`, { method: 'PATCH',
    headers: { authorization: 'admin', 'x-super': 'true', 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Updated Name', email: 'updated@example.org', role: 'editor' }) });
  assert.equal(ok.status, 200);
  const json = await ok.json();
  assert.equal(json.member.name, 'Updated Name');
  assert.equal(json.member.email, 'updated@example.org');
  assert.equal(json.member.role, 'editor');
});

test('only a verified admin can restore a recently removed staff member', async t => {
  const app = express();
  app.use(express.json());
  app.use('/api/admin/staff', createStaffInviteRouter(
    { query: async () => ({ rows: [] }) },
    (req, res, next) => {
      if (req.headers.authorization) setVerifiedStaff(res, {
        staffId: 'admin-sub-1',
        role: req.headers.authorization,
        sessionActive: true,
        mfaComplete: true,
      });
      next();
    },
    async () => ({}),
    {
      restore: async ({ staffUserId }) => ({
        id: staffUserId, name: 'Restored User', email: 'restored@example.org', role: 'editor', isSuperAdmin: false,
      }),
    },
  ));
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise(resolve => server.close(resolve)));
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}/api/admin/staff`;

  assert.equal((await fetch(`${base}/2/restore`, { method: 'POST', headers: { authorization: 'editor' } })).status, 403);
  const ok = await fetch(`${base}/2/restore`, { method: 'POST', headers: { authorization: 'admin' } });
  assert.equal(ok.status, 200);
  const json = await ok.json();
  assert.equal(json.member.email, 'restored@example.org');
});

test('only a super admin can invite another super admin', async t => {
  const app = express();
  app.use(express.json());
  app.use('/api/admin/staff', createStaffInviteRouter(
    { query: async () => ({ rows: [] }) },
    (req, res, next) => {
      if (req.headers.authorization) setVerifiedStaff(res, {
        staffId: 'admin-sub-1',
        role: req.headers.authorization,
        isSuperAdmin: req.headers['x-super'] === 'true',
        sessionActive: true,
        mfaComplete: true,
      });
      next();
    },
    async ({ email, name, role, actorIsSuperAdmin }) => {
      if (role === 'super_admin' && !actorIsSuperAdmin) return { error: 'super_admin_protected' };
      return { email, name, role, isSuperAdmin: role === 'super_admin' };
    },
  ));
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise(resolve => server.close(resolve)));
  await once(server, 'listening');
  const url = `http://127.0.0.1:${server.address().port}/api/admin/staff`;
  const body = JSON.stringify({ email: 'super@example.org', name: 'Super User', role: 'super_admin' });

  assert.equal((await fetch(url, {
    method: 'POST',
    headers: { authorization: 'admin', 'content-type': 'application/json' },
    body,
  })).status, 403);

  const ok = await fetch(url, {
    method: 'POST',
    headers: { authorization: 'admin', 'x-super': 'true', 'content-type': 'application/json' },
    body,
  });
  assert.equal(ok.status, 201);
  const json = await ok.json();
  assert.equal(json.invitation.isSuperAdmin, true);
});
