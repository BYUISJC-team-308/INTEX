import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createApp } from './index.js';
import { publicMarkersFromResponse, publicPillarLabel } from '../client/features/public/mapData.js';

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

test('the default app keeps inquiry intake unavailable', async () => {
  const status = await fetch(base + '/api/inquiries/status');
  assert.deepEqual(await status.json(), { available: false });
  assert.equal((await fetch(base + '/api/inquiries', { method: 'POST' })).status, 404);
});

test('public map remains empty until the approved projection is integrated', async () => {
  const response = await fetch(base + '/api/public/map');
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    status: 'awaiting_approved_reports', asOf: null, entries: [],
  });
});

test('map display filter rejects private or withdrawn fixtures', () => {
  const approved = {
    id: 'sample-1', title: 'Illustrative community project', pillars: ['Education'], reportCount: 1,
    summary: 'Fixture only', latitude: -9.4, longitude: 160,
    status: 'approved', consentGranted: true, photoConsentGranted: true,
    visibility: 'public', locationPrecision: 'community', withdrawnAt: null,
    photoUrl: '/media/public/approved-photo.webp', privateNotes: 'never display',
  };
  const entries = [
    approved,
    { ...approved, id: 'pending', status: 'pending' },
    { ...approved, id: 'rejected', status: 'rejected' },
    { ...approved, id: 'withdrawn', withdrawnAt: '2026-11-30T00:00:00Z' },
    { ...approved, id: 'deleted', deletedAt: '2026-11-30T00:00:00Z' },
    { ...approved, id: 'no-consent', consentGranted: false },
    { ...approved, id: 'exact-location', locationPrecision: 'exact' },
    { ...approved, id: 'outside-region', longitude: 180 },
  ];
  assert.deepEqual(publicMarkersFromResponse({ entries }), [{
    id: approved.id, title: approved.title, pillars: approved.pillars, reportCount: 1,
    summary: approved.summary, latitude: approved.latitude, longitude: approved.longitude,
    photoUrl: approved.photoUrl, activities: [],
  }]);
  assert.equal(publicMarkersFromResponse({ entries: [{ ...approved, photoConsentGranted: false }] })[0].photoUrl, null);
  assert.equal(publicMarkersFromResponse({ entries: [{ ...approved, id: 'eastern-temotu', longitude: 169.9 }] }).length, 1);
});

test('map uses the client presentation names for public focus areas', () => {
  assert.equal(publicPillarLabel('Basic Human Needs'), 'Clean water & shelter');
  assert.equal(publicPillarLabel('Education'), 'Education');
  assert.equal(publicPillarLabel('Job Creation'), 'Job creation');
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

test('the removed judge demo redirects to the temporary reviewer sign-in', async () => {
  const response = await fetch(base + '/demo', { redirect: 'manual' });
  assert.equal(response.status, 308);
  assert.equal(response.headers.get('location'), '/review');
});
