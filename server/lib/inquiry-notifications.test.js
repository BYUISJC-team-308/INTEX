import assert from 'node:assert/strict';
import { test } from 'node:test';
import { planInquiryNotifications } from './inquiry-notifications.js';

const persisted = {
  inquiryId: 'inquiry-123', submitterEmail: 'supporter@example.org',
  assignedStaffId: 'staff-456', assignedStaffEmail: 'staff@example.org',
};

test('plans an acknowledgment and assigned-staff alert with stable identities', () => {
  const first = planInquiryNotifications(persisted);
  const retry = planInquiryNotifications(persisted);
  assert.deepEqual(first, retry);
  assert.deepEqual(first.map(({ kind, to }) => ({ kind, to })), [
    { kind: 'acknowledgment', to: 'supporter@example.org' },
    { kind: 'assigned_staff_alert', to: 'staff@example.org' },
  ]);
  assert.notEqual(first[0].key, first[1].key);
  assert.notEqual(planInquiryNotifications({ ...persisted, inquiryId: 'inquiry-124' })[0].key, first[0].key);
});

test('a mock transport sees only safe template fields, not inquiry details', async () => {
  const details = {
    ...persisted, beneficiaryName: 'Private name', message: 'Private medical detail',
    photoUrl: '/private/photo.jpg', exactLocation: '-9.43, 160.04',
  };
  const sent = [];
  const mockTransport = { send: async (message) => { sent.push(message); return { accepted: true }; } };
  for (const message of planInquiryNotifications(details)) await mockTransport.send(message);
  assert.equal(sent.length, 2);
  const serialized = JSON.stringify(sent);
  for (const secret of ['Private name', 'Private medical detail', '/private/photo.jpg', '-9.43, 160.04']) {
    assert.equal(serialized.includes(secret), false, secret);
  }
});

test('does not plan a message without persisted identity or a verified recipient', () => {
  assert.throws(() => planInquiryNotifications({ ...persisted, inquiryId: '' }), TypeError);
  assert.throws(() => planInquiryNotifications({ ...persisted, assignedStaffEmail: '' }), TypeError);
});
