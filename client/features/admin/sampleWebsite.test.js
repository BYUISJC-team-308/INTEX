import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contentIssue, updateSampleEntries, websitePermissions, withdrawSampleConsent } from './sampleWebsite.js';

const permission = { person: 'Sample person', giver: 'Sample guardian', date: '2025-01-01', isMinor: true };
const image = { id: 'sample-photo', alt: 'Sample photo', consent: [permission] };
const content = { title: 'Sample story', body: 'Sample copy', images: [image], consent: [permission] };
const entry = { id: 'sample-entry', kind: 'story', published: content, draft: { status: 'In review', value: content } };

test('the sample grants publishing to admin and owner roles and drafting to editors', () => {
  for (const role of ['admin', 'owner']) {
    assert.deepEqual(websitePermissions(role), { canEdit: true, canPublish: true });
  }
  assert.deepEqual(websitePermissions('editor'), { canEdit: true, canPublish: false });
  for (const role of ['viewer', 'unknown', undefined]) {
    assert.deepEqual(websitePermissions(role), { canEdit: false, canPublish: false });
  }
});

test('guardian consent is required for child stories and their photos; invalid dates and preview links are blocked', () => {
  assert.match(contentIssue(content, 'story'), /story permission/);
  const story = { ...content, consent: [{ ...permission, guardianConfirmed: true }] };
  assert.match(contentIssue(story, 'story'), /every photo/);
  const ready = { ...story, images: [{ ...image, consent: story.consent }] };
  assert.equal(contentIssue(ready, 'story'), '');
  assert.match(contentIssue({ ...ready, linkPage: 'constructor', linkLabel: 'Open' }, 'story'), /Choose a page/);
  assert.equal(contentIssue({ ...ready, linkPage: 'contact', linkLabel: 'Get in touch' }, 'story'), '');
  assert.match(contentIssue({
    ...ready, consent: [{ ...story.consent[0], date: '2025-02-30' }],
  }, 'story'), /story permission/);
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
