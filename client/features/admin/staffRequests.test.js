import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readStaffSession } from './staffRequests.js';

function stubSession(t, hostname, hostedStatus, local) {
  const originalLocation = Object.getOwnPropertyDescriptor(globalThis, 'location');
  Object.defineProperty(globalThis, 'location', { configurable: true, value: { hostname } });
  t.after(() => {
    if (originalLocation) Object.defineProperty(globalThis, 'location', originalLocation);
    else delete globalThis.location;
  });

  return t.mock.method(globalThis, 'fetch', async (path) => {
    if (path === '/api/staff/session') return new Response(null, { status: hostedStatus });
    assert.equal(path, '/api/staff-auth/session');
    return Response.json(local);
  });
}

test('a signed-out hosted session takes precedence over an available local rehearsal', async (t) => {
  const request = stubSession(t, '127.0.0.1', 401, { available: true });
  assert.deepEqual(await readStaffSession(), { hosted: true });
  assert.equal(request.mock.callCount(), 1);
});

test('an unconfigured or unavailable hosted session never opens a demo workspace', async (t) => {
  const request = stubSession(t, 'staff.example.test', 404, { available: true });
  assert.deepEqual(await readStaffSession(), { available: false });
  assert.equal(request.mock.callCount(), 1);
});

test('a hosted authentication failure never falls back to the local rehearsal', async (t) => {
  const request = stubSession(t, '127.0.0.1', 503, { available: true });
  await assert.rejects(readStaffSession(), /Staff sign-in unavailable/);
  assert.equal(request.mock.callCount(), 1);
});

test('an explicitly enabled loopback rehearsal can still start a local session', async (t) => {
  const local = { available: true, account: null, accounts: [] };
  const request = stubSession(t, '127.0.0.1', 404, local);
  assert.deepEqual(await readStaffSession(), local);
  assert.equal(request.mock.callCount(), 2);
});
