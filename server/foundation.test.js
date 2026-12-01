import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createApp } from './index.js';

let server;
let base;

before(async () => {
  server = createApp().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = 'http://127.0.0.1:' + server.address().port;
});
after(() => server?.close());

test('public overview contains no fabricated impact figures', async () => {
  const response = await fetch(base + '/api/public/overview');
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    status: 'awaiting_approved_reports', asOf: null, metrics: [],
  });
});

test('staff and field API areas stay closed before authentication is integrated', async () => {
  for (const area of ['admin', 'field']) {
    const response = await fetch(base + '/api/' + area + '/reports');
    assert.equal(response.status, 503);
    assert.equal(response.headers.get('cache-control'), 'no-store');
  }
});

test('protected APIs deny every method and ignore a forged client role', async () => {
  for (const area of ['admin', 'field']) {
    for (const method of ['GET', 'POST', 'PUT', 'DELETE']) {
      const response = await fetch(base + '/api/' + area + '/reports', {
        method,
        headers: { 'x-staff-role': 'admin' },
      });
      assert.equal(response.status, 503, `${area} ${method}`);
      assert.equal(response.headers.get('cache-control'), 'no-store');
      assert.deepEqual(await response.json(), {
        error: area === 'admin' ? 'staff_auth_not_configured' : 'field_auth_not_configured',
      });
    }
  }
});

test('unknown API paths do not return the public app shell', async () => {
  const response = await fetch(base + '/api/unknown');
  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), { error: 'not_found' });
});
