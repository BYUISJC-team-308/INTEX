import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import pg from 'pg';
import { createPostgresInquiryRateLimiter } from './inquiry-rate-limit.js';

test('rejects a missing store, weak key, or invalid limits', () => {
  const pool = { connect() {} };
  assert.throws(() => createPostgresInquiryRateLimiter(null, { secret: randomBytes(32) }), TypeError);
  assert.throws(() => createPostgresInquiryRateLimiter(pool, { secret: 'short' }), TypeError);
  assert.throws(() => createPostgresInquiryRateLimiter(pool, { secret: randomBytes(32), maxContact: 0 }), TypeError);
});

const connectionString = process.env.INTEX_CRM_TEST_DATABASE_URL;
test('PostgreSQL atomically limits concurrent contact and global bursts', {
  skip: !connectionString && 'Use a disposable local PostgreSQL database for the shared rate-store test.',
}, async (t) => {
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(connectionString).hostname));
  const pool = new pg.Pool({ connectionString });
  t.after(() => pool.end());
  await pool.query(readFileSync(new URL('../../db/migrations/011_inquiry_rate_attempts.sql', import.meta.url), 'utf8'));
  const secret = randomBytes(32);
  const options = { secret, windowMs: 60_000, maxGlobal: 3, maxContact: 2 };
  const limiter = createPostgresInquiryRateLimiter(pool, options);
  const secondInstance = createPostgresInquiryRateLimiter(pool, options);
  const email = `burst-${randomUUID()}@example.org`;
  const sameContact = await Promise.all(Array.from({ length: 4 }, (_, index) =>
    (index % 2 ? secondInstance : limiter).consume(email)));
  assert.equal(sameContact.filter((result) => result.allowed).length, 2);
  assert.equal(sameContact.filter((result) => !result.allowed).length, 2);
  assert.ok(sameContact.some((result) => result.retryAfterMs > 0));
  assert.equal((await limiter.consume(`other-${randomUUID()}@example.org`)).allowed, true);
  const globalBlock = await limiter.consume(`third-${randomUUID()}@example.org`);
  assert.equal(globalBlock.allowed, false);
  assert.ok(globalBlock.retryAfterMs > 0);
  const { rows } = await pool.query('SELECT key_hash FROM inquiry_rate_attempt ORDER BY attempted_at DESC LIMIT 6');
  assert.ok(rows.every((row) => /^[0-9a-f]{64}$/u.test(row.key_hash)));
  assert.ok(rows.every((row) => !row.key_hash.includes(email)));
});
