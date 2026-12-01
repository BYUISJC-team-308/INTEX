import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAuditEvent } from './audit-event.js';

const base = {
  requestId: 'req_123', actorId: 'staff_7', surface: 'admin',
  action: 'crm.contacts.export', targetType: 'contact', targetId: null,
  outcome: 'allowed', occurredAt: '2026-12-01T20:00:00Z',
};

test('an allowed audit event has a stable, minimal shape', () => {
  const event = createAuditEvent({ ...base, token: 'secret', body: 'private inquiry' });
  assert.deepEqual(event, {
    occurredAt: '2026-12-01T20:00:00.000Z', requestId: 'req_123',
    actorId: 'staff_7', surface: 'admin', action: 'crm.contacts.export',
    targetType: 'contact', targetId: null, outcome: 'allowed',
  });
  assert.equal(Object.isFrozen(event), true);
});

test('a denied anonymous attempt records no invented actor', () => {
  const event = createAuditEvent({ ...base, actorId: null, outcome: 'denied' });
  assert.equal(event.actorId, null);
  assert.equal(event.outcome, 'denied');
});

test('allowed operations cannot omit the actor and IDs cannot contain contact details', () => {
  assert.throws(() => createAuditEvent({ ...base, actorId: null }), TypeError);
  assert.throws(() => createAuditEvent({ ...base, actorId: 'person@example.com' }), TypeError);
  assert.throws(() => createAuditEvent({ ...base, targetId: 'person@example.com' }), TypeError);
});

test('invalid action, source and timestamp fail closed', () => {
  assert.throws(() => createAuditEvent({ ...base, action: 'Export contact records' }), TypeError);
  assert.throws(() => createAuditEvent({ ...base, surface: 'public' }), TypeError);
  assert.throws(() => createAuditEvent({ ...base, occurredAt: 'invalid' }), TypeError);
});
