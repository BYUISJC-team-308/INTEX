import { publicContent } from '../public/publicContent.js';
import { canPublishWebsite, consentComplete } from './sampleWebsite.js';
import { websiteValueIssue } from '../../../server/lib/website-value.js';
import { legacyPageDraftId, mergeDraftChanges } from '../../../server/lib/website-drafts.js';
import { demoPublishedStories, usesLocalStoryPreview } from '../public/demoStories.js';
export { isPreviewLink } from '../../../server/lib/website-value.js';

export const previewKey = 'intex.website-content.preview.v1';
export const emptyPreview = { changes: {}, posts: [] };
export const versionLimit = 20;
const startingVersion = { id: 'starting-version', label: 'Starting version' };

const snapshotOf = ({ changes, posts, photoPermissions = {} }) => ({ changes, posts, photoPermissions });
const pageFields = new Map(Object.values(publicContent).flatMap((groups) =>
  Object.values(groups).flat()).map((field) => [field.id, field]));

export function listPageDrafts(namedDrafts, legacyChanges) {
  const legacy = Object.keys(legacyChanges ?? {}).length
    ? [{ id: legacyPageDraftId, name: 'Earlier page edits', page: 'home', section: 'home-hero', changes: legacyChanges }]
    : [];
  return [...legacy, ...(namedDrafts ?? [])];
}

export function reviewLocalPageDrafts(data, ids, approve, role) {
  if (!canPublishWebsite(role) || !ids.length) return null;
  const drafts = listPageDrafts(data.pageDrafts, data.pageDraft);
  const selected = drafts.filter(({ id }) => ids.includes(id));
  if (selected.length !== ids.length) return null;
  const legacy = ids.includes(legacyPageDraftId) ? {} : data.pageDraft;
  const remaining = (data.pageDrafts ?? []).filter(({ id }) => !ids.includes(id));
  if (!approve) return { ...data, pageDraft: legacy, pageDrafts: remaining };
  const merged = mergeDraftChanges(selected);
  if (!merged) return null;
  const next = publishPageDraft({ ...data, pageDrafts: remaining, pageDraft: merged }, role);
  return next && { ...next, pageDraft: legacy, pageDrafts: remaining };
}

export function pageDraftIssue(draft) {
  for (const [id, { value, permission }] of Object.entries(draft)) {
    const field = pageFields.get(id);
    if (!field) return 'A draft field is no longer available. Discard the page drafts and try again.';
    const issue = websiteValueIssue(field, value);
    if (issue) return issue;
    if (field.kind === 'photo' && value && value !== field.value && !consentComplete(permission ? [permission] : [])) {
      return 'Complete the photo permission and date before publishing.';
    }
  }
  return '';
}
export function publishPageDraft(data, role) {
  if (!canPublishWebsite(role) || !Object.keys(data.pageDraft ?? {}).length || pageDraftIssue(data.pageDraft)) return null;
  const changes = { ...data.changes };
  const photoPermissions = { ...data.photoPermissions };
  for (const [id, { value, permission }] of Object.entries(data.pageDraft)) {
    if (value === pageFields.get(id).value) delete changes[id];
    else changes[id] = value;
    if (permission) photoPermissions[id] = permission;
    else delete photoPermissions[id];
  }
  return nextContentVersion(data, { ...data, changes, photoPermissions, pageDraft: {} }, {
    label: 'Published page drafts', scope: 'Website pages',
    detail: Object.keys(data.pageDraft).map((id) => pageFields.get(id).label).join(', '), role,
  });
}

export function loadContentPreview() {
  let data = emptyPreview;
  try {
    const saved = JSON.parse(window.localStorage.getItem(previewKey));
    if (saved?.changes && typeof saved.changes === 'object' && Array.isArray(saved.posts)) data = saved;
    else {
      const previous = JSON.parse(window.localStorage.getItem('intex.admin-mock.website.v1'));
      if (Array.isArray(previous)) {
        const posts = previous.filter((item) => item.kind === 'story' && item.id !== 'sample-education' && (item.draft?.value || item.published));
        data = { ...emptyPreview, posts };
      }
    }
  } catch {
    // Browser storage may be disabled.
  }
  if (typeof window === 'undefined' || !usesLocalStoryPreview(window.location?.hostname) || data.demoStoriesSeeded) return data;
  const ids = new Set(data.posts.map(({ id }) => id));
  const seeded = { ...data, demoStoriesSeeded: true,
    posts: [...data.posts, ...demoPublishedStories.filter(({ id }) => !ids.has(id))] };
  try { return saveContentPreview(seeded); }
  catch { return seeded; }
}

export function contentVersions(data) {
  return [{ ...(data.version ?? startingVersion), snapshot: snapshotOf(data) }, ...(data.history ?? [])];
}

function withoutWithdrawnConsent(snapshot, withdrawal) {
  const sources = new Set(withdrawal.photoSources ?? []);
  const changes = { ...snapshot.changes };
  const photoPermissions = { ...snapshot.photoPermissions };
  for (const [id, value] of Object.entries(changes)) {
    if (!sources.has(value)) continue;
    delete changes[id];
    delete photoPermissions[id];
  }
  const removePhotos = (value) => value && { ...value, images: value.images.filter(({ src }) => !sources.has(src)) };
  const posts = snapshot.posts.filter(({ id }) => id !== withdrawal.postId).map((item) => ({
    ...item,
    ...(item.published && { published: removePhotos(item.published) }),
    ...(item.draft?.value && { draft: { ...item.draft, value: removePhotos(item.draft.value) } }),
  }));
  return { changes, posts, photoPermissions };
}

export function nextContentVersion(data, next, action, { withdrawal, restoredFrom } = {}) {
  const current = contentVersions(data)[0];
  let snapshot = snapshotOf(next);
  if (!withdrawal && !restoredFrom && JSON.stringify(snapshot) === JSON.stringify(current.snapshot)) {
    return next.pageDraft === data.pageDraft && next.pageDrafts === data.pageDrafts
      ? data : { ...data, pageDraft: next.pageDraft, pageDrafts: next.pageDrafts };
  }

  let history = [current, ...(data.history ?? [])].slice(0, versionLimit - 1);
  if (withdrawal) {
    // Scrub every retained copy so a restore cannot bring withdrawn content back.
    snapshot = withoutWithdrawnConsent(snapshot, withdrawal);
    history = history.map((entry) => ({
      ...entry,
      ...(withdrawal.postId && entry.postId === withdrawal.postId && { detail: 'Story consent withdrawn' }),
      snapshot: withoutWithdrawnConsent(entry.snapshot, withdrawal),
    }));
  }
  return {
    ...snapshot,
    ...(data.demoStoriesSeeded && { demoStoriesSeeded: true }),
    ...(next.pageDraft && { pageDraft: Object.fromEntries(Object.entries(next.pageDraft)
      .filter(([, { value }]) => !withdrawal?.photoSources?.includes(value))) }),
    ...(next.pageDrafts && { pageDrafts: next.pageDrafts.map((draft) => ({
      ...draft, changes: Object.fromEntries(Object.entries(draft.changes)
        .filter(([, { value }]) => !withdrawal?.photoSources?.includes(value))),
    })).filter(({ changes }) => Object.keys(changes).length) }),
    version: { id: crypto.randomUUID(), at: new Date().toISOString(), ...action, ...(restoredFrom && { restoredFrom }) },
    history,
  };
}

export function restoredContentVersion(data, versionId, expectedCurrentId, role) {
  if (!canPublishWebsite(role) || Object.keys(data.pageDraft ?? {}).length || data.pageDrafts?.length) return null;
  const [current, ...previous] = contentVersions(data);
  if (current.id !== expectedCurrentId) return null;
  const selected = previous.find(({ id }) => id === versionId);
  if (!selected) return null;
  return nextContentVersion(data, selected.snapshot, {
    label: 'Restored an earlier version',
    scope: 'Whole website preview',
    detail: selected.label,
    role,
  }, { restoredFrom: selected.id });
}

export function saveContentPreview(data, storage = window.localStorage) {
  let next = data;
  for (;;) {
    try {
      storage.setItem(previewKey, JSON.stringify(next));
      return next;
    } catch (error) {
      if (error.name !== 'QuotaExceededError' || (next.history?.length ?? 0) <= 1) throw error;
      next = { ...next, history: next.history.slice(0, -1) };
    }
  }
}
