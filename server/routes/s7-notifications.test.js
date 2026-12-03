import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';
import pg from 'pg';
import { createApp } from '../index.js';
import { createInquiryNotificationOutbox } from '../lib/inquiry-outbox.js';
import { setVerifiedStaff } from '../lib/staff-access.js';

const connectionString = process.env.INTEX_S7_TEST_DATABASE_URL;
test('S7 queues one acknowledgment and owner alert, and retries a failed send', {
  skip: !connectionString && 'Set INTEX_S7_TEST_DATABASE_URL to a disposable local database with migrations through 027.',
}, async (t) => {
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(connectionString).hostname));
  const pool = new pg.Pool({ connectionString });
  const subject = `s7-${randomUUID()}`;
  const staffEmail = `s7-staff-${randomUUID()}@example.test`;
  const submitterEmail = `s7-submitter-${randomUUID()}@example.test`;
  const { rows: [staff] } = await pool.query(`
    INSERT INTO staff_user (staff_email, staff_name, staff_role, auth_subject, access_role)
    VALUES ($1, 'S7 test staff', 'Field Officer', $2, 'admin') RETURNING staff_user_id AS id
  `, [staffEmail, subject]);
  const app = createApp({ crm: {
    pool, intakeEnabled: true, notificationsEnabled: true,
    rateLimiter: { async consume() { return { allowed: true }; } },
    verifyStaff(_req, res, next) {
      setVerifiedStaff(res, { staffId: subject, role: 'admin', sessionActive: true, mfaComplete: true });
      next();
    },
  } });
  const server = app.listen(0, '127.0.0.1');
  t.after(async () => {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await pool.end();
  });
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  const payload = {
    inquiry_type: 'donor', name: 'S7 Test Submitter', email: submitterEmail,
    country: 'United States', state_province: 'Utah', pillars: ['education'],
    support_types: ['funding'], giving_range: 'exploring', message: 'Test inquiry private text',
    consent_contact: true, newsletter_opt_in: false, source_page: '/contact', website_url: '',
  };
  const retryKey = randomUUID();
  const submit = () => fetch(`${base}/api/inquiries`, { method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': retryKey },
    body: JSON.stringify(payload) });
  assert.equal((await submit()).status, 201);
  assert.equal((await submit()).status, 200);
  const { rows: [saved] } = await pool.query(`
    SELECT i.inquiry_id AS id, s.supporter_id AS "contactId", s.crm_revision AS revision
    FROM inquiry i JOIN supporter s USING (supporter_id) WHERE s.email = $1
  `, [submitterEmail]);
  let notices = (await pool.query('SELECT * FROM inquiry_notification_outbox WHERE inquiry_id = $1', [String(saved.id)])).rows;
  assert.equal(notices.length, 1);
  assert.equal(notices[0].kind, 'acknowledgment');
  assert.equal(notices[0].recipient_email, submitterEmail);
  assert.ok(!notices[0].body_text.includes(payload.message));
  const assign = (revision) => fetch(`${base}/api/admin/crm/contacts/${saved.contactId}`, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ownerId: staff.id, revision, status: 'New' }),
  });
  const assigned = await assign(saved.revision);
  assert.equal(assigned.status, 200);
  const { revision } = await assigned.json();
  assert.equal((await assign(revision)).status, 200);
  notices = (await pool.query('SELECT * FROM inquiry_notification_outbox WHERE inquiry_id = $1 ORDER BY outbox_id', [String(saved.id)])).rows;
  assert.deepEqual(notices.map((row) => row.kind), ['acknowledgment', 'assigned_staff_alert']);
  assert.equal(notices[1].recipient_email, staffEmail);
  assert.ok(!notices[1].body_text.includes(payload.message));
  let rejectStaffOnce = true;
  const sent = [];
  const outbox = createInquiryNotificationOutbox(pool, { transport: { async send(message) {
    if (message.kind === 'assigned_staff_alert' && rejectStaffOnce) {
      rejectStaffOnce = false;
      throw new Error('test_delivery_failure');
    }
    sent.push(message.kind);
    return { messageId: `provider-${message.kind}` };
  } } });
  assert.deepEqual(await outbox.deliverPending(), { attempted: 2, sent: 1, failed: 1 });
  assert.deepEqual(sent, ['acknowledgment']);
  assert.deepEqual(await outbox.deliverPending(), { attempted: 0, sent: 0, failed: 0 });
  await pool.query("UPDATE inquiry_notification_outbox SET next_attempt_at = now() - interval '1 minute' WHERE status = 'failed' AND inquiry_id = $1", [String(saved.id)]);
  assert.deepEqual(await outbox.deliverPending(), { attempted: 1, sent: 1, failed: 0 });
  assert.deepEqual(sent, ['acknowledgment', 'assigned_staff_alert']);
  const { rows: final } = await pool.query('SELECT status, attempts, provider_message_id FROM inquiry_notification_outbox WHERE inquiry_id = $1 ORDER BY outbox_id', [String(saved.id)]);
  assert.deepEqual(final.map((row) => [row.status, row.attempts, row.provider_message_id]),
    [['sent', 1, 'provider-acknowledgment'], ['sent', 2, 'provider-assigned_staff_alert']]);
  assert.equal((await pool.query('SELECT count(*)::integer AS count FROM inquiry WHERE inquiry_id = $1', [saved.id])).rows[0].count, 1);

  const secondKey = randomUUID();
  const secondMessage = 'A second private test inquiry';
  const secondSubmit = await fetch(`${base}/api/inquiries`, { method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': secondKey },
    body: JSON.stringify({ ...payload, message: secondMessage }),
  });
  assert.equal(secondSubmit.status, 201);
  const { rows: [second] } = await pool.query('SELECT inquiry_id AS id FROM inquiry WHERE retry_key = $1', [secondKey]);
  const secondNotices = (await pool.query('SELECT kind, body_text FROM inquiry_notification_outbox WHERE inquiry_id = $1', [String(second.id)])).rows;
  assert.equal(secondNotices.length, 2);
  assert.ok(secondNotices.every((row) => !row.body_text.includes(secondMessage)));
  let rejectAcknowledgmentOnce = true;
  const secondOutbox = createInquiryNotificationOutbox(pool, { transport: { async send(message) {
    if (message.kind === 'acknowledgment' && rejectAcknowledgmentOnce) {
      rejectAcknowledgmentOnce = false;
      throw new Error('test_delivery_failure');
    }
    return { messageId: `second-${message.kind}` };
  } } });
  assert.deepEqual(await secondOutbox.deliverPending(), { attempted: 2, sent: 1, failed: 1 });
  assert.equal((await pool.query('SELECT count(*)::integer AS count FROM inquiry WHERE inquiry_id = $1', [second.id])).rows[0].count, 1);
  await pool.query("UPDATE inquiry_notification_outbox SET next_attempt_at = now() - interval '1 minute' WHERE status = 'failed' AND inquiry_id = $1", [String(second.id)]);
  assert.deepEqual(await secondOutbox.deliverPending(), { attempted: 1, sent: 1, failed: 0 });
  assert.equal((await pool.query('SELECT count(*)::integer AS count FROM inquiry_notification_outbox WHERE inquiry_id = $1 AND status = $2', [String(second.id), 'sent'])).rows[0].count, 2);
});
