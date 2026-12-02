import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApp } from '../index.js';

test('inquiry intake cannot be enabled without a shared limiter', () => {
  assert.throws(() => createApp({ crm: { pool: {}, intakeEnabled: true } }), /shared rate limiter/u);
});

test('inquiry route returns 429 with retry guidance and fails closed on limiter errors', async (t) => {
  const seen = [];
  let decision = { allowed: false, retryAfterMs: 1_250 };
  const app = createApp({ crm: {
    intakeEnabled: true,
    pool: { connect() { throw new Error('Inquiry should not be saved'); } },
    rateLimiter: { async consume(email) { seen.push(email); if (decision instanceof Error) throw decision; return decision; } },
  } });
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
  await once(server, 'listening');
  const url = `http://127.0.0.1:${server.address().port}/api/inquiries`;
  const submit = (body) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

  const limited = await submit({ email: ' PERSON@Example.org ' });
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('retry-after'), '2');
  assert.equal(limited.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await limited.json(), { error: 'rate_limited' });
  assert.deepEqual(seen, ['person@example.org']);

  decision = { allowed: true, retryAfterMs: 0 };
  assert.equal((await submit({ email: 'bad-email' })).status, 400);
  assert.deepEqual(seen, ['person@example.org', null]);

  decision = new Error('private database detail');
  const unavailable = await submit({ email: 'person@example.org' });
  assert.equal(unavailable.status, 503);
  assert.deepEqual(await unavailable.json(), { error: 'inquiry_unavailable' });
});
