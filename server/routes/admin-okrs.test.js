import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';
import pg from 'pg';
import { createApp } from '../index.js';
import { setVerifiedStaff } from '../lib/staff-access.js';

const connectionString = process.env.INTEX_OKR_TEST_DATABASE_URL;

test('custom key results persist and can be changed only by admins', {
  skip: !connectionString && 'Use a fresh local intex_r8_rehearsal database with bootstrap samples and migrations.',
}, async (t) => {
  const database = new URL(connectionString);
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(database.hostname));
  assert.equal(database.pathname, '/intex_r8_rehearsal');

  const pool = new pg.Pool({ connectionString });
  const objective = 'Rehearsal objective ' + randomUUID();
  let role;
  const server = createApp({
    fieldReview: {
      pool,
      verifyStaff(_req, res, next) {
        if (role) setVerifiedStaff(res, { staffId: 'okr-fixture', role, sessionActive: true, mfaComplete: true });
        next();
      },
    },
  }).listen(0, '127.0.0.1');
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    try {
      await pool.query('DELETE FROM admin_key_result WHERE objective = $1', [objective]);
    } finally {
      await pool.end();
    }
  });
  await once(server, 'listening');

  const base = 'http://127.0.0.1:' + server.address().port + '/api/admin/okrs';
  const send = (method, data, id) => fetch(id ? base + '/' + id : base, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  const results = async () => {
    const response = await send('GET');
    assert.equal(response.status, 200);
    return (await response.json()).results.filter((result) => result.objective === objective);
  };

  const manual = { objective, title: 'Train volunteers', target: '12', mode: 'manual', manualValue: '3.50' };
  assert.equal((await send('GET')).status, 401);
  assert.equal((await send('POST', manual)).status, 401);

  role = 'editor';
  assert.deepEqual(await results(), []);
  assert.equal((await send('POST', manual)).status, 403);

  role = 'admin';
  assert.equal((await send('POST', { ...manual, target: '0' })).status, 400);
  assert.equal((await send('POST', manual)).status, 201);
  const [saved] = await results();
  assert.equal(saved.title, manual.title);
  assert.equal(saved.progress, '3.50');

  role = 'viewer';
  assert.equal((await results())[0].id, saved.id);
  assert.equal((await send('PUT', { ...manual, revision: saved.revision }, saved.id)).status, 403);

  role = 'admin';
  const edit = { ...manual, manualValue: '5', revision: saved.revision };
  assert.equal((await send('PUT', edit, saved.id)).status, 200);
  assert.equal((await send('PUT', edit, saved.id)).status, 409);
  assert.equal((await results())[0].progress, '5.00');

  const automatic = {
    objective, title: 'Count approved reports', mode: 'automatic', target: '4',
    startsOn: '2026-12-01', endsOn: '2026-12-01',
  };
  assert.equal((await send('POST', { ...automatic, endsOn: '2026-11-30' })).status, 400);
  assert.equal((await send('POST', automatic)).status, 201);
  const tracked = (await results()).find(({ title }) => title === automatic.title);
  assert.equal(tracked.manualValue, null);
  assert.equal(tracked.progress, '0', 'Pending bootstrap reports are excluded');
});
