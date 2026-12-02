import assert from 'node:assert/strict';
import { test } from 'node:test';
import pg from 'pg';
import { createStaffLoginRateLimiter } from './staff-login-rate-limit.js';

test('login limiter rejects a missing pool or invalid quota', () => {
  assert.throws(() => createStaffLoginRateLimiter(null), TypeError);
  assert.throws(() => createStaffLoginRateLimiter({ connect() {} }, { maxStarts: 0 }), TypeError);
});

const connectionString = process.env.INTEX_STAFF_TEST_DATABASE_URL;
test('PostgreSQL limits concurrent login starts across two instances', {
  skip: !connectionString && 'Use a disposable local PostgreSQL database with migration 015.',
}, async (t) => {
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(connectionString).hostname));
  const pool = new pg.Pool({ connectionString });
  t.after(() => pool.end());
  await pool.query('TRUNCATE staff_login_rate_attempt');
  const options = { maxStarts: 3, windowMs: 60_000 };
  const first = createStaffLoginRateLimiter(pool, options);
  const second = createStaffLoginRateLimiter(pool, options);
  const results = await Promise.all(Array.from({ length: 5 }, (_, index) =>
    (index % 2 ? second : first).consume()));
  assert.equal(results.filter((result) => result.allowed).length, 3);
  assert.equal(results.filter((result) => !result.allowed).length, 2);
  assert.ok(results.filter((result) => !result.allowed).every((result) => result.retryAfterMs > 0));
});
