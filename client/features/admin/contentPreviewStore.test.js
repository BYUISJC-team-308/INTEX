import assert from 'node:assert/strict';
import { test } from 'node:test';
import { publicContent } from '../public/publicContent.js';
import {
  contentVersions, emptyPreview, nextContentVersion, restoredContentVersion,
  publishPageDraft, reviewLocalPageDrafts, saveContentPreview, versionLimit,
} from './contentPreviewStore.js';

const edit = { label: 'Saved page changes', scope: 'Home · Hero', detail: 'Page headline', role: 'admin' };
const baseline = { changes: { headline: 'Existing draft' }, posts: [] };

test('page drafts stay separate until an admin publishes, with the previous page in history', () => {
  const field = publicContent.home['home-hero'].find(({ kind }) => kind === 'text');
  const draft = { ...emptyPreview, pageDraft: { [field.id]: { value: 'Reviewed headline' } } };
  assert.deepEqual(contentVersions(draft)[0].snapshot.changes, {});
  assert.equal(publishPageDraft(draft, 'editor'), null);
  assert.equal(publishPageDraft(draft, 'owner'), null);
  const published = publishPageDraft(draft, 'admin');
  assert.deepEqual(published.pageDraft, {});
  assert.equal(published.changes[field.id], 'Reviewed headline');
  assert.deepEqual(published.history[0].snapshot.changes, {});
});

test('approving selected named drafts keeps other drafts and rejects conflicting selections', () => {
  const headline = 'home.home-hero.2';
  const description = 'about.title-card.intro';
  const drafts = [
    { id: 'home', changes: { [headline]: { value: 'New headline' } } },
    { id: 'about', changes: { [description]: { value: 'New description' } } },
    { id: 'alternative', changes: { [headline]: { value: 'Another headline' } } },
  ];
  const pending = { ...emptyPreview, pageDrafts: drafts };
  assert.equal(reviewLocalPageDrafts(pending, ['home', 'alternative'], true, 'admin'), null);
  assert.equal(reviewLocalPageDrafts(pending, ['home'], true, 'editor'), null);
  const approved = reviewLocalPageDrafts(pending, ['home', 'about'], true, 'admin');
  assert.deepEqual(approved.changes, { [headline]: 'New headline', [description]: 'New description' });
  assert.deepEqual(approved.pageDrafts, [drafts[2]]);
  assert.deepEqual(pending.changes, {});
});

test('publishing rejects incomplete guardian consent and withdrawal removes the draft photo', () => {
  const field = Object.values(publicContent).flatMap((groups) => Object.values(groups).flat())
    .find(({ kind }) => kind === 'photo');
  const draft = { ...emptyPreview, pageDraft: { [field.id]: {
    value: 'sample-image', permission: { person: 'Child', giver: 'Guardian', date: '2025-01-01', isMinor: true },
  } } };
  assert.equal(publishPageDraft(draft, 'admin'), null);
  const withdrawn = nextContentVersion(draft, draft, edit, { withdrawal: { photoSources: ['sample-image'] } });
  assert.deepEqual(withdrawn.pageDraft, {});
});

test('a pre-existing preview becomes the baseline, and a restore can itself be undone', () => {
  const edited = nextContentVersion(baseline, { ...baseline, changes: { headline: 'New headline' } }, edit);
  const [current, start] = contentVersions(edited);
  assert.equal(current.detail, 'Page headline');
  assert.ok(current.at);
  assert.equal(start.label, 'Starting version');
  assert.equal(start.snapshot.changes.headline, 'Existing draft');
  assert.equal(nextContentVersion(edited, edited, edit), edited);

  const restored = restoredContentVersion(edited, start.id, current.id, 'admin');
  assert.equal(restored.changes.headline, 'Existing draft');
  assert.equal(restored.version.restoredFrom, start.id);
  assert.equal(restored.history[0].id, current.id);
  assert.equal(restoredContentVersion(restored, current.id, restored.version.id, 'admin').changes.headline, 'New headline');
  assert.equal(restoredContentVersion(restored, current.id, current.id, 'admin'), null);
  assert.equal(restoredContentVersion(edited, start.id, current.id, 'editor'), null);
});

test('a normal post removal can be restored', () => {
  const post = { id: 'post', published: { title: 'Sample', images: [] } };
  const published = nextContentVersion(emptyPreview, { ...emptyPreview, posts: [post] }, edit);
  const removed = nextContentVersion(published, { ...published, posts: [] }, edit);
  assert.deepEqual(restoredContentVersion(removed, published.version.id, removed.version.id, 'admin').posts, [post]);
});

test('consent withdrawal scrubs all saved copies of media and stories before rollback', () => {
  const photo = { id: 'photo', src: 'sample-image' };
  const other = { id: 'other', src: 'different-image' };
  const story = { id: 'story', published: { title: 'Published', images: [photo, other] }, draft: { value: { images: [photo] } } };
  const before = nextContentVersion(emptyPreview, {
    changes: { hero: photo.src, logo: other.src },
    photoPermissions: { hero: { owner: 'sample' }, logo: { owner: 'sample' } },
    posts: [story],
  }, { ...edit, postId: story.id });
  const removed = nextContentVersion(before, before, edit, { withdrawal: { photoSources: [photo.src] } });
  for (const { snapshot } of contentVersions(removed)) {
    assert.equal(snapshot.changes.hero, undefined);
    assert.equal(snapshot.photoPermissions.hero, undefined);
    if (snapshot.posts.length) {
      assert.equal(snapshot.changes.logo, other.src);
      assert.deepEqual(snapshot.posts[0].published.images, [other]);
      assert.deepEqual(snapshot.posts[0].draft.value.images, []);
    }
  }
  const consentWithdrawn = nextContentVersion(removed, removed, edit, { withdrawal: { postId: story.id } });
  assert.ok(contentVersions(consentWithdrawn).every(({ snapshot }) => !snapshot.posts.length));
  assert.equal(consentWithdrawn.history.find(({ postId }) => postId === story.id).detail, 'Story consent withdrawn');
});

test('version retention caps the list and keeps the immediately preceding version when storage is limited', () => {
  let data = baseline;
  for (let i = 0; i < versionLimit + 2; i += 1) {
    data = nextContentVersion(data, { ...data, changes: { headline: String(i) } }, edit);
  }
  assert.equal(contentVersions(data).length, versionLimit);
  let stored;
  const storage = { setItem(_key, encoded) {
    const candidate = JSON.parse(encoded);
    if (candidate.history.length > 2) throw new DOMException('Full', 'QuotaExceededError');
    stored = candidate;
  } };
  assert.deepEqual(saveContentPreview(data, storage), stored);
  assert.equal(stored.history.length, 2);
  assert.equal(stored.history[0].id, data.history[0].id);
  assert.throws(() => saveContentPreview(data, {
    setItem() { throw new DOMException('Full', 'QuotaExceededError'); },
  }), { name: 'QuotaExceededError' });
});
