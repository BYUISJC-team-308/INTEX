import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import pg from 'pg';
import {
  clearStaffSessionCookie, createStaffSessionIdentityVerifier,
  createStaffSessionStore, readStaffSessionCookie, staffSessionCookie, staffSessionCsrfToken,
} from './staff-session.js';

test('session cookies require a single opaque token and carry secure attributes', () => {
  const token = 'a'.repeat(43);
  assert.match(staffSessionCookie(token), /^__Host-intex_staff=.*; Path=\/; Max-Age=28800; Secure; HttpOnly; SameSite=Strict$/u);
  assert.equal(readStaffSessionCookie(`other=1; __Host-intex_staff=${token}`), token);
  assert.equal(readStaffSessionCookie(`__Host-intex_staff=${token}; __Host-intex_staff=${token}`), null);
  assert.equal(readStaffSessionCookie('__Host-intex_staff=bad'), null);
  assert.match(clearStaffSessionCookie(), /Max-Age=0; Secure; HttpOnly/u);
  assert.throws(() => staffSessionCookie('not-a-token'), TypeError);
});

test('cookie identity verifier keeps writes closed until CSRF is configured', async () => {
  const token = 'b'.repeat(43);
  const verifier = createStaffSessionIdentityVerifier({ verify: async (value) => ({ subject: value }) });
  assert.deepEqual(await verifier({ method: 'GET', headers: { cookie: `__Host-intex_staff=${token}` } }), { subject: token });
  assert.equal(await verifier({ method: 'POST', headers: { cookie: `__Host-intex_staff=${token}` } }), null);
});

test('cookie-backed writes require matching HTTPS origin and CSRF token', async () => {
  const token = 'c'.repeat(43);
  const csrfSecret = 's'.repeat(32);
  const origin = 'https://intex.3-08.is404.net';
  const csrf = staffSessionCsrfToken(token, csrfSecret);
  const verifier = createStaffSessionIdentityVerifier({ verify: async () => ({ subject: 'staff-1' }) },
    { origin, csrfSecret });
  const request = (headers) => ({ method: 'POST', headers: { cookie: `__Host-intex_staff=${token}`, ...headers } });
  assert.equal(await verifier(request({ origin, 'x-csrf-token': 'x'.repeat(43) })), null);
  assert.equal(await verifier(request({ origin: 'https://elsewhere.example', 'x-csrf-token': csrf })), null);
  assert.equal(await verifier(request({ 'x-csrf-token': csrf })), null);
  assert.equal(await verifier(request({ origin })), null);
  assert.deepEqual(await verifier(request({ origin, 'x-csrf-token': csrf })), { subject: 'staff-1' });
  assert.throws(() => createStaffSessionIdentityVerifier({ verify() {} }, { origin, csrfSecret: 'short' }), TypeError);
  assert.throws(() => staffSessionCsrfToken(token, 'short'), TypeError);
});

const connectionString = process.env.INTEX_STAFF_TEST_DATABASE_URL;
test('PostgreSQL sessions expire, revoke and never store a raw bearer token', {
  skip: !connectionString && 'Set INTEX_STAFF_TEST_DATABASE_URL to a disposable local database with staff migrations.',
}, async (t) => {
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(connectionString).hostname));
  const pool = new pg.Pool({ connectionString });
  const subject = `staff-${randomUUID()}`;
  t.after(async () => {
    await pool.query('DELETE FROM staff_user WHERE auth_subject = $1', [subject]);
    await pool.end();
  });
  await pool.query(`
    INSERT INTO staff_user (staff_email, staff_name, staff_role, auth_subject, access_role)
    VALUES ($1, 'Session Fixture', 'Field Officer', $2, 'editor')
  `, [`fixture-${randomUUID()}@example.org`, subject]);
  const store = createStaffSessionStore(pool);
  await assert.rejects(() => store.issue({ subject, sessionActive: true, mfaComplete: false }), TypeError);
  const token = await store.issue({ subject, sessionActive: true, mfaComplete: true });
  assert.equal(token.length, 43);
  assert.deepEqual(await store.verify(token), { subject, sessionActive: true, mfaComplete: true });
  const { rows } = await pool.query('SELECT token_hash FROM staff_session WHERE auth_subject = $1', [subject]);
  assert.equal(rows[0].token_hash.length, 64);
  assert.notEqual(rows[0].token_hash, token);
  assert.equal(await store.revoke(token), true);
  assert.equal(await store.verify(token), null);
  assert.equal(await store.revoke(token), false);
  const expiring = await store.issue({ subject, sessionActive: true, mfaComplete: true });
  await pool.query(`UPDATE staff_session
    SET created_at = clock_timestamp() - interval '9 hours',
        expires_at = clock_timestamp() - interval '1 hour'
    WHERE auth_subject = $1`, [subject]);
  assert.equal(await store.verify(expiring), null);
  await pool.query("UPDATE staff_user SET access_role = 'admin' WHERE auth_subject = $1", [subject]);
  const expiresAt = new Date(Date.now() + 60_000).toISOString();
  const temporaryStore = createStaffSessionStore(pool, { subject, expiresAt });
  const temporaryToken = await temporaryStore.issue({ subject, sessionActive: true, temporaryTa: true });
  assert.deepEqual(await temporaryStore.verify(temporaryToken), {
    subject, sessionActive: true, temporaryTa: true,
  });
  assert.equal(await store.verify(temporaryToken), null);
  const elapsedStore = createStaffSessionStore(pool, { subject, expiresAt: '2000-01-01T00:00:00.000Z' });
  assert.equal(await elapsedStore.verify(temporaryToken), null);
  assert.equal(await elapsedStore.issue({ subject, sessionActive: true, temporaryTa: true }), null);
  const [temporaryRow] = (await pool.query(
    'SELECT expires_at, mfa_completed_at FROM staff_session WHERE auth_subject = $1 AND mfa_completed_at IS NULL',
    [subject],
  )).rows;
  assert.equal(temporaryRow.expires_at.toISOString(), expiresAt);
  assert.equal(temporaryRow.mfa_completed_at, null);

  await pool.query('UPDATE staff_user SET access_role = NULL WHERE auth_subject = $1', [subject]);
  assert.equal(await store.issue({ subject, sessionActive: true, mfaComplete: true }), null);
});

test('disabling TA access denies a TA session without affecting email-MFA sessions', async () => {
  const token = 't'.repeat(43);
  const subject = 'temporary-subject';
  const expiresAt = '2026-12-11T00:00:00.000Z';
  let mfaComplete = false;
  const pool = {
    async query(_sql, [, configuredSubject, deadline]) {
      return { rows: mfaComplete || (configuredSubject === subject && deadline === expiresAt)
        ? [{ auth_subject: subject, mfa_complete: mfaComplete }] : [] };
    },
  };
  const disabled = createStaffSessionStore(pool);
  const enabled = createStaffSessionStore(pool, { subject, expiresAt });
  assert.equal(await disabled.issue({ subject, sessionActive: true, temporaryTa: true }), null);
  assert.equal(await enabled.issue({ subject: 'someone-else', sessionActive: true, temporaryTa: true }), null);
  assert.deepEqual(await enabled.verify(token), { subject, sessionActive: true, temporaryTa: true });
  assert.equal(await disabled.verify(token), null);
  mfaComplete = true;
  assert.deepEqual(await disabled.verify(token), { subject, sessionActive: true, mfaComplete: true });
});
