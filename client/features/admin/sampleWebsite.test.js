import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canEditWebsite, canPublishWebsite, contentIssue, updateSampleEntries, withdrawSampleConsent } from './sampleWebsite.js';

const permission = { person: 'Sample person', giver: 'Sample guardian', date: '2025-01-01', isMinor: true };
const image = { id: 'sample-photo', alt: 'Sample photo', consent: [permission] };
const content = { title: 'Sample story', body: 'Sample copy', images: [image], consent: [permission] };
const entry = { id: 'sample-entry', kind: 'story', published: content, draft: { status: 'In review', value: content } };

test('staff editors save drafts and only admins publish', () => {
  for (const role of ['admin', 'editor']) assert.equal(canEditWebsite(role), true);
  for (const role of ['owner', 'viewer', 'unknown', undefined]) assert.equal(canEditWebsite(role), false);
  assert.equal(canPublishWebsite('admin'), true);
  for (const role of ['editor', 'owner', 'viewer', undefined]) assert.equal(canPublishWebsite(role), false);
});

test('guardian consent is required for child stories and their photos; invalid dates and preview links are blocked', () => {
  assert.match(contentIssue(content), /story permission/);
  const story = { ...content, consent: [{ ...permission, guardianConfirmed: true }] };
  assert.match(contentIssue(story), /Photo 1 needs a completed permission record/);
  const ready = { ...story, images: [{ ...image, consent: story.consent }] };
  assert.equal(contentIssue(ready), '');
  assert.match(contentIssue({ ...ready, linkPage: 'constructor', linkLabel: 'Open' }), /Choose a page/);
  assert.equal(contentIssue({ ...ready, linkPage: 'contact', linkLabel: 'Get in touch' }), '');
  assert.match(contentIssue({
    ...ready, consent: [{ ...story.consent[0], date: '2025-02-30' }],
  }), /story permission/);
});

test('withdrawing a photo clears it from both versions and a stale review cannot restore it', () => {
  const withdrawn = withdrawSampleConsent(entry, image);
  assert.deepEqual(withdrawn.published.images, []);
  assert.deepEqual(withdrawn.draft.value.images, []);
  assert.deepEqual(entry.published.images, [image]);
  assert.equal(updateSampleEntries([withdrawn], entry, { ...entry, draft: null }), null);
  const updated = { ...withdrawn, draft: null };
  const other = { id: 'other', draft: null, published: content };
  assert.deepEqual(updateSampleEntries([withdrawn, other], withdrawn, updated), [updated, other]);
  assert.deepEqual(withdrawSampleConsent(entry), { ...entry, draft: null, published: null });
});
