export const previewKey = 'intex.website-content.preview.v1';
export const emptyPreview = { changes: {}, posts: [] };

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

export function saveContentPreview(data) {
  window.localStorage.setItem(previewKey, JSON.stringify(data));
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
