import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createInquiryNotificationOutbox } from './inquiry-outbox.js';

test('rejects invalid outbox configuration and unpersisted enqueue inputs', async () => {
  assert.throws(() => createInquiryNotificationOutbox(null), /PostgreSQL pool/);
  const outbox = createInquiryNotificationOutbox({ async query() { return { rows: [] }; } });
  await assert.rejects(
    () => outbox.enqueue({ inquiryId: '', submitterEmail: 'a@example.org', assignedStaffId: '1', assignedStaffEmail: 'b@example.org' }),
    /Persisted inquiry/,
  );
  await assert.rejects(() => outbox.deliverPending(), /mail transport/);
});

test('enqueues deterministic messages with ON CONFLICT DO NOTHING deduplication', async () => {
  const seen = new Set();
  const outbox = createInquiryNotificationOutbox({
    async query(sql, values) {
      assert.match(sql, /ON CONFLICT \(notification_key\) DO NOTHING/);
      if (seen.has(values[0])) return { rows: [] };
      seen.add(values[0]);
      return { rows: [{ outboxId: String(seen.size), key: values[0], kind: values[2], status: 'pending' }] };
    },
  });

  const payload = {
    inquiryId: '42',
    submitterEmail: 'donor@example.org',
    assignedStaffId: '7',
    assignedStaffEmail: 'staff@example.org',
  };
  const first = await outbox.enqueue(payload);
  const second = await outbox.enqueue(payload);
  assert.equal(first.length, 2);
  assert.equal(second.length, 0);
});

test('deliverPending marks sent messages and retains failed deliveries for retry', async () => {
  const updates = [];
  const outbox = createInquiryNotificationOutbox(
    {
      async query(sql, values) {
        if (sql.startsWith('WITH due')) {
          assert.match(sql, /FOR UPDATE SKIP LOCKED/);
          assert.match(sql, /SET status = 'sending'/);
          return {
            rows: [
              {
                outboxId: '1',
                key: 'inquiry:42:acknowledgment',
                kind: 'acknowledgment',
                to: 'donor@example.org',
                subject: 'We received your inquiry',
                text: 'Thank you for contacting Solomon Rise & Care Association.',
                attempts: 0,
              },
              {
                outboxId: '2',
                key: 'inquiry:42:staff:7',
                kind: 'assigned_staff_alert',
                to: 'staff@example.org',
                subject: 'New inquiry assigned',
                text: 'An inquiry has been assigned to you.',
                attempts: 0,
              },
            ],
          };
        }
        updates.push({ sql, values });
        return { rows: [], rowCount: 1 };
      },
    },
    {
      transport: {
        async send(message) {
          if (message.kind === 'assigned_staff_alert') throw new Error('SES sandbox rejected');
        },
      },
    },
  );

  const summary = await outbox.deliverPending();
  assert.deepEqual(summary, { attempted: 2, sent: 1, failed: 1 });
  assert.match(updates[0].sql, /SET status = 'sent'/);
  assert.equal(updates[0].values[0], '1');
  assert.match(updates[0].values[1], /^[0-9a-f-]{36}$/);
  assert.match(updates[1].sql, /SET status = 'failed'/);
  assert.deepEqual(updates[1].values, ['2', updates[0].values[1], 'SES sandbox rejected']);
});
