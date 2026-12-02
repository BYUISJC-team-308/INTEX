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
        role: req.headers.authorization, sessionActive: true, mfaComplete: true });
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
  assert.equal(calls, 0);
  const response = await fetch(url, { method: 'POST', headers: { authorization: 'admin',
    'content-type': 'application/json' }, body });
  assert.equal(response.status, 201);
  assert.equal(calls, 1);
});
