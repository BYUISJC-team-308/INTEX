import assert from 'node:assert/strict';
import { test } from 'node:test';
import pg from 'pg';
import { createStaffOauthStore, matchingOauthState, readOauthStateCookie,
  oauthStateCookie } from './staff-oauth.js';

test('OAuth state cookie is secure and rejects duplicate or mismatched state', () => {
  const state = 'a'.repeat(43);
  assert.match(oauthStateCookie(state), /Secure; HttpOnly; SameSite=Lax/u);
  assert.equal(readOauthStateCookie(`__Host-intex_oauth=${state}`), state);
  assert.equal(readOauthStateCookie(`__Host-intex_oauth=${state}; __Host-intex_oauth=${state}`), null);
  assert.equal(matchingOauthState(state, 'b'.repeat(43)), false);
  assert.equal(matchingOauthState(state, state), true);
});

const connectionString = process.env.INTEX_STAFF_TEST_DATABASE_URL;
test('PostgreSQL consumes OAuth state only once and stores a hash', {
  skip: !connectionString && 'Use a disposable local PostgreSQL database with migration 014.',
}, async (t) => {
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(connectionString).hostname));
  const pool = new pg.Pool({ connectionString });
  t.after(() => pool.end());
  const store = createStaffOauthStore(pool);
  const attempt = await store.start();
  assert.equal(attempt.state.length, 43);
  assert.equal(attempt.challenge.length, 43);
  const { rows } = await pool.query('SELECT state_hash FROM staff_oauth_attempt');
  assert.ok(rows.every((row) => row.state_hash !== attempt.state && row.state_hash.length === 64));
  assert.ok(await store.consume(attempt.state));
  assert.equal(await store.consume(attempt.state), null);
});
