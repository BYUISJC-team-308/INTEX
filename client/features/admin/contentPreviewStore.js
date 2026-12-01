import { canEditWebsite } from './sampleWebsite.js';

export const previewKey = 'intex.website-content.preview.v1';
export const emptyPreview = { changes: {}, posts: [] };
export const versionLimit = 20;
const startingVersion = { id: 'starting-version', label: 'Starting version' };

const snapshotOf = ({ changes, posts, photoPermissions = {} }) => ({ changes, posts, photoPermissions });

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
  if (!withdrawal && !restoredFrom && JSON.stringify(snapshot) === JSON.stringify(current.snapshot)) return data;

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
    version: { id: crypto.randomUUID(), at: new Date().toISOString(), ...action, ...(restoredFrom && { restoredFrom }) },
    history,
  };
}

export function restoredContentVersion(data, versionId, expectedCurrentId, role) {
  if (!canEditWebsite(role)) return null;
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
