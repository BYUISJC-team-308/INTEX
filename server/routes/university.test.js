import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import pg from 'pg';
import { createApp } from '../index.js';
import { setVerifiedStaff } from '../lib/staff-access.js';

const connectionString = process.env.INTEX_UNIVERSITY_TEST_DATABASE_URL;

test('university intake stays disabled with the default app', async (t) => {
  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port + '/api';
  const response = await fetch(base + '/public/university/problems');
  assert.deepEqual(await response.json(), { available: false, problems: [] });
  assert.equal((await fetch(base + '/admin/university/problems')).status, 503);
});

test('a published problem accepts applications and exposes them only to verified reviewers', {
  skip: !connectionString && 'Set INTEX_UNIVERSITY_TEST_DATABASE_URL to a disposable local database with migrations and test-staff.',
}, async (t) => {
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(connectionString).hostname));
  const pool = new pg.Pool({ connectionString });
  let role;
  const server = createApp({ university: {
    pool, intakeEnabled: true,
    verifyStaff(_req, res, next) {
      if (role) setVerifiedStaff(res, { staffId: 'test-staff', role, sessionActive: true, mfaComplete: true });
      next();
    },
  } }).listen(0, '127.0.0.1');
  let id;
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    try {
      if (id) {
        await pool.query('DELETE FROM university_application WHERE problem_id = $1', [id]);
        await pool.query('DELETE FROM university_problem WHERE problem_id = $1', [id]);
      }
    } finally {
      await pool.end();
    }
  });
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port + '/api';
  const staff = base + '/admin/university/problems';
  const publicBoard = base + '/public/university/problems';
  const list = () => fetch(publicBoard).then((res) => res.json());
  const send = (url, method, payload) => fetch(url, {
    method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
  });
  const problem = { title: 'Sample clean water project', description: 'Assess local tank maintenance options.' };
  const application = { teamName: 'Sample University', contactName: 'Test Student', email: 'team@example.test', proposal: 'Survey tank maintenance needs.' };
  role = 'editor';
  const created = await send(staff, 'POST', problem);
  assert.equal(created.status, 201);
  ({ id } = await created.json());
  const apply = (payload) => send(`${publicBoard}/${id}/applications`, 'POST', payload);
  const queue = `${staff}/${id}/applications`;
  const change = (status) => send(`${staff}/${id}/status`, 'PATCH', { status });
  assert.ok(!(await list()).problems.some((problem) => problem.id === id));
  assert.equal((await apply(application)).status, 404);
  assert.equal((await change('open')).status, 403);
  role = 'admin';
  assert.equal((await change('open')).status, 200);
  assert.deepEqual((await list()).problems.find((problem) => problem.id === id), { id, ...problem });
  assert.equal((await apply({ ...application, proposal: '' })).status, 400);
  assert.equal((await apply({ ...application, website: 'spam' })).status, 202);
  assert.equal((await fetch(queue).then((res) => res.json())).applications.length, 0);
  assert.equal((await apply(application)).status, 202);
  assert.equal((await apply({ ...application, email: 'TEAM@example.test', proposal: 'Retry' })).status, 202);
  role = 'editor';
  const saved = (await fetch(queue).then((res) => res.json())).applications;
  assert.equal(saved.length, 1);
  const { teamName, contactName, email, proposal } = saved[0];
  assert.deepEqual({ teamName, contactName, email, proposal }, application);
  assert.ok(!JSON.stringify(await list()).includes(application.email));
  role = 'viewer';
  assert.equal((await fetch(queue)).status, 403);
  role = undefined;
  assert.equal((await fetch(queue)).status, 401);
  role = 'admin';
  assert.equal((await change('closed')).status, 200);
  assert.ok(!(await list()).problems.some((problem) => problem.id === id));
  assert.equal((await apply(application)).status, 404);
  assert.equal((await fetch(queue).then((res) => res.json())).applications.length, 1);
});
