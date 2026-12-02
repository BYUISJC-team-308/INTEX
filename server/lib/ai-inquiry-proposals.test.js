import assert from 'node:assert/strict';
import { test } from 'node:test';
import { prepareReplyDraft, prepareTriageProposal } from './ai-inquiry-proposals.js';

const inquiry = {
  contactConsent: true,
  aiUseConsent: { scope: 'inquiry_assistance', grantedAt: '2026-12-02T18:00:00Z', withdrawnAt: null },
  inquiryType: 'donor', pillars: ['Education'], supportTypes: ['funding'],
  message: 'Private message about a named beneficiary', email: 'person@example.test',
  photo: 'private-image-bytes',
};

test('keeps only bounded C4 suggestion labels from an injected response', () => {
  const proposal = prepareTriageProposal(inquiry, {
    type: 'donor', pillars: ['Education'], valueHint: 'interest', spam: false,
    ownerQueue: 'fundraising', explanation: inquiry.message, token: 'secret',
  });
  assert.deepEqual(proposal, {
    source: 'ai', status: 'pending_review', inputSchema: 'inquiry_assistance_v1',
    type: 'donor', pillars: ['Education'], valueHint: 'interest', spam: false,
    ownerQueue: 'fundraising',
  });
  assert.equal(Object.isFrozen(proposal), true);
  assert.equal(Object.isFrozen(proposal.pillars), true);
  assert.doesNotMatch(JSON.stringify(proposal), /beneficiary|person@example|private-image|secret/);
});

test('rejects missing consent and unrecognized triage labels before creating a proposal', () => {
  const response = { type: 'donor', pillars: [], valueHint: 'interest', spam: false, ownerQueue: 'general' };
  assert.throws(() => prepareTriageProposal({ ...inquiry, aiUseConsent: null }, response), /consent/);
  assert.throws(() => prepareTriageProposal(inquiry, { ...response, ownerQueue: 'admin' }), /bounded triage/);
  assert.throws(() => prepareTriageProposal(inquiry, { ...response, pillars: ['Other'] }), /unsupported labels/);
  assert.throws(() => prepareTriageProposal(inquiry, { ...response, spam: 'false' }), /bounded triage/);
});

test('prepares only an unsent C7-compatible C6 draft from an injected response', () => {
  const draft = prepareReplyDraft(inquiry, {
    text: ' Thank you for your interest. A staff member will follow up. ',
    recipient: 'person@example.test', sendNow: true,
  }, { id: 'draft_1', revision: 1 });
  assert.deepEqual(draft, {
    id: 'draft_1', revision: 1, kind: 'inquiry_reply', source: 'ai',
    status: 'pending_review', text: 'Thank you for your interest. A staff member will follow up.',
  });
  assert.equal(Object.isFrozen(draft), true);
  assert.equal(draft.recipient, undefined);
  assert.equal(draft.sendNow, undefined);
  assert.throws(() => prepareReplyDraft(inquiry, { text: 'Contact person@example.test' },
    { id: 'draft_2', revision: 1 }), /private reply draft/);
  assert.throws(() => prepareReplyDraft(inquiry, { text: 'See https://example.org' },
    { id: 'draft_2', revision: 1 }), /private reply draft/);
  assert.throws(() => prepareReplyDraft(inquiry, { text: 'Hello' },
    { id: 'draft_2', revision: 0 }), /private reply draft/);
});
