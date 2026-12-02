import assert from 'node:assert/strict';
import { test } from 'node:test';
import pg from 'pg';
import { createStaffAuditStore } from './audit-store.js';

test('rejects missing pool and invalid audit inputs before querying', async () => {
  assert.throws(() => createStaffAuditStore(null), /PostgreSQL pool/);

  let queried = false;
  const store = createStaffAuditStore({
    async query() {
      queried = true;
      return { rows: [] };
    },
  });

  await assert.rejects(
    () => store.record({
      requestId: 'req_1',
      actorId: null,
      surface: 'admin',
      action: 'crm.export',
      targetType: 'contact',
      outcome: 'allowed',
    }),
    /verified actor ID/,
  );
  await assert.rejects(
    () => store.record({
      requestId: 'req_2',
      actorId: 'staff@example.org',
      surface: 'admin',
      action: 'crm.export',
      targetType: 'contact',
      outcome: 'allowed',
    }),
    /opaque identifier/,
  );
  assert.equal(queried, false);
});

test('persists sanitized allowed and denied audit events with parameterized SQL', async () => {
  const calls = [];
  const store = createStaffAuditStore({
    async query(sql, values) {
      calls.push({ sql, values });
      return {
        rows: [{
          auditEventId: '1',
          occurredAt: values[1],
          requestId: values[0],
          actorId: values[2].actorId,
          surface: values[2].surface,
          action: values[2].action,
          targetType: values[2].targetType,
          targetId: values[2].targetId,
          outcome: values[2].outcome,
        }],
      };
    },
  });

  const allowed = await store.record({
    requestId: 'req_allowed_1',
    actorId: 'sub_123',
    surface: 'admin',
    action: 'crm.export',
    targetType: 'contact_csv',
    targetId: 'batch_9',
    outcome: 'allowed',
    occurredAt: '2026-12-02T20:00:00.000Z',
    secretToken: 'should-not-pass',
  });
  assert.equal(allowed.actorId, 'sub_123');
  assert.equal(calls[0].values.length, 3);
  assert.match(calls[0].sql, /INSERT INTO staff_audit_event/);
  assert.equal(calls[0].values[2].secretToken, undefined);

  const denied = await store.record({
    requestId: 'req_denied_1',
    surface: 'field',
    action: 'report.submit',
    targetType: 'field_entry',
    outcome: 'denied',
    occurredAt: '2026-12-02T20:01:00.000Z',
  });
  assert.equal(denied.actorId, null);
  assert.equal(denied.outcome, 'denied');
});

test('listRecent validates filters and bounds limit', async () => {
  const calls = [];
  const store = createStaffAuditStore({
    async query(sql, values) {
      calls.push({ sql, values });
      return { rows: [] };
    },
  });

  await assert.rejects(() => store.listRecent({ limit: 0 }), /between 1 and 200/);
  await assert.rejects(() => store.listRecent({ limit: 201 }), /between 1 and 200/);
  await assert.rejects(() => store.listRecent({ surface: 'public' }), /admin or field/);
  await assert.rejects(() => store.listRecent({ outcome: 'unknown' }), /allowed or denied/);

  await store.listRecent({ limit: 25, surface: 'admin', outcome: 'denied' });
  assert.deepEqual(calls[0].values, ['admin', 'denied', 25]);
  assert.match(calls[0].sql, /WHERE surface = \$1 AND outcome = \$2/);
});

const auditDbUrl = process.env.INTEX_AUDIT_TEST_DATABASE_URL;
test('PostgreSQL persists and filters staff audit events', {
  skip: !auditDbUrl && 'Set INTEX_AUDIT_TEST_DATABASE_URL to a disposable local database with migrations 006 and 022.',
}, async (t) => {
  const pool = new pg.Pool({ connectionString: auditDbUrl });
  t.after(() => pool.end());
  const store = createStaffAuditStore(pool);

  const saved = await store.record({
    requestId: `req_${Date.now()}`,
    actorId: 'staff_sub_1',
    surface: 'admin',
    action: 'crm.export',
    targetType: 'contact_csv',
    outcome: 'allowed',
  });
  assert.ok(saved.auditEventId);
  const recent = await store.listRecent({ limit: 5, surface: 'admin', outcome: 'allowed' });
  assert.ok(recent.some((row) => row.requestId === saved.requestId));
});
