import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAiApproval, authorizeAiRelease } from './ai-approval.js';
import { setVerifiedStaff } from './staff-access.js';

const draft = { id: 'draft_17', revision: 2, kind: 'inquiry_reply', source: 'ai',
  status: 'pending_review', text: 'Thank you for your inquiry.' };
function reviewer(role = 'editor') {
  const res = {};
  setVerifiedStaff(res, { staffId: 'staff_1', role, sessionActive: true, mfaComplete: true });
  return res;
}

test('a verified staff member must deliberately approve the exact AI draft', () => {
  assert.throws(() => createAiApproval({}, draft, { confirmed: true }), /authorized staff/);
  assert.throws(() => createAiApproval(reviewer(), draft), /deliberate/);
  assert.throws(() => createAiApproval(reviewer('viewer'), draft, { confirmed: true }), /authorized staff/);
  const approval = createAiApproval(reviewer(), draft, { confirmed: true });
  assert.equal(approval.approvedBy, 'staff_1');
  assert.match(approval.contentHash, /^[a-f0-9]{64}$/);
  assert.equal(Object.isFrozen(approval), true);
});

test('release fails closed for unapproved, edited, stale, or revoked output', () => {
  const res = reviewer();
  const approval = createAiApproval(res, draft, { confirmed: true });
  const current = { ...draft, status: 'approved' };
  assert.throws(() => authorizeAiRelease(res, draft, approval), /current.*AI draft/);
  assert.throws(() => authorizeAiRelease(res, current, null), /current human approval/);
  assert.throws(() => authorizeAiRelease(res, { ...current, revision: 3 }, approval), /current human approval/);
  assert.throws(() => authorizeAiRelease(res, { ...current, text: 'Changed after review.' }, approval), /current human approval/);
  assert.throws(() => authorizeAiRelease(res, current, { ...approval, status: 'revoked' }), /current human approval/);
  assert.throws(() => authorizeAiRelease({}, current, approval), /authorized staff/);
  assert.deepEqual(authorizeAiRelease(res, current, approval), {
    draftId: 'draft_17', revision: 2, kind: 'inquiry_reply', text: draft.text,
  });
});

test('public output needs an admin and rejects malformed or unbounded drafts', () => {
  const publicDraft = { ...draft, kind: 'public_content' };
  assert.throws(() => createAiApproval(reviewer('editor'), publicDraft, { confirmed: true }), /authorized staff/);
  const admin = reviewer('admin');
  const approval = createAiApproval(admin, publicDraft, { confirmed: true });
  assert.equal(authorizeAiRelease(admin, { ...publicDraft, status: 'approved' }, approval).kind, 'public_content');
  assert.throws(() => createAiApproval(admin, { ...draft, text: 'x'.repeat(8001) }, { confirmed: true }), /bounded/);
  assert.throws(() => createAiApproval(admin, { ...draft, source: 'manual' }, { confirmed: true }), /AI draft/);
});
