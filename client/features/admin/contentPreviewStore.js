import { publicContent } from '../public/publicContent.js';
import { canPublishWebsite, consentComplete } from './sampleWebsite.js';

export const previewKey = 'intex.website-content.preview.v1';
export const emptyPreview = { changes: {}, posts: [] };
export const versionLimit = 20;
const startingVersion = { id: 'starting-version', label: 'Starting version' };

const snapshotOf = ({ changes, posts, photoPermissions = {} }) => ({ changes, posts, photoPermissions });
const pageFields = new Map(Object.values(publicContent).flatMap((groups) =>
  Object.values(groups).flat()).map((field) => [field.id, field]));

export function pageDraftIssue(draft) {
  for (const [id, { value, permission }] of Object.entries(draft)) {
    const field = pageFields.get(id);
    if (!field) return 'A draft field is no longer available. Discard the page drafts and try again.';
    if (/heading|headline/i.test(field.label) && !value.trim()) return 'Enter a heading before publishing.';
    if (field.kind === 'link' && !isPreviewLink(value)) return 'Use a site path such as /about or an HTTPS address.';
    if (field.kind === 'count' && value && (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)))) {
      return 'Enter a whole, non-negative employee count.';
    }
    if (field.kind === 'date' && value) {
      const date = new Date(value + 'T00:00:00Z');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
        return 'Enter a valid business start date.';
      }
    }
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
  try {
    const saved = JSON.parse(window.localStorage.getItem(previewKey));
    if (saved?.changes && typeof saved.changes === 'object' && Array.isArray(saved.posts)) return saved;
    const previous = JSON.parse(window.localStorage.getItem('intex.admin-mock.website.v1'));
    if (Array.isArray(previous)) {
      const posts = previous.filter((item) => item.kind === 'story' && item.id !== 'sample-education' && (item.draft?.value || item.published));
      return { ...emptyPreview, posts };
    }
  } catch {
    // Browser storage may be disabled.
  }
  return emptyPreview;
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
    return next.pageDraft === data.pageDraft ? data : { ...data, pageDraft: next.pageDraft };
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
    ...(next.pageDraft && { pageDraft: Object.fromEntries(Object.entries(next.pageDraft)
      .filter(([, { value }]) => !withdrawal?.photoSources?.includes(value))) }),
    version: { id: crypto.randomUUID(), at: new Date().toISOString(), ...action, ...(restoredFrom && { restoredFrom }) },
    history,
  };
}

export function restoredContentVersion(data, versionId, expectedCurrentId, role) {
  if (!canPublishWebsite(role) || Object.keys(data.pageDraft ?? {}).length) return null;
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

export function isPreviewLink(value) {
  if (/^#[\w-]+$/.test(value)) return true;
  if (/^\/(?![\/\\])/.test(value) && !/[\\\s]/.test(value)) return true;
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}
