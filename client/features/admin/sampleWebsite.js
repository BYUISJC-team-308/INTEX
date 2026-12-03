import { publicRoutes } from '../public/publicRoutes.js';
import { consentComplete } from '../../../server/lib/story-consent.js';
export { consentComplete };

export function canEditWebsite(role) {
  return role === 'editor' || canPublishWebsite(role);
}

export function canPublishWebsite(role) {
  return role === 'admin';
}

export function updateSampleEntries(entries, previous, next) {
  const targetId = next?.id ?? previous.id;
  const current = entries.find(({ id }) => id === targetId);
  if (JSON.stringify(current) !== JSON.stringify(previous)) return null;
  if (!next) return entries.filter(({ id }) => id !== targetId);
  return current ? entries.map((entry) => entry === current ? next : entry) : [...entries, next];
}

export function withdrawSampleConsent(item, photo) {
  const withoutPhoto = (value) => value && {
    ...value,
    images: value.images.filter(({ id }) => id !== photo.id),
  };
  if (!photo) return { ...item, published: null, draft: null };
  return {
    ...item,
    published: withoutPhoto(item.published),
    draft: item.draft && { ...item.draft, value: withoutPhoto(item.draft.value) },
  };
}

export function contentIssue(value) {
  if (!value) return '';
  if (!value.title.trim() || !value.body.trim()) return 'Enter a title and some text.';
  if (value.destination === 'university' && !value.rubric?.trim()) return 'Add an evaluation rubric before publishing this problem.';
  if (value.linkLabel?.trim() && !Object.hasOwn(publicRoutes, value.linkPage)) return 'Choose a page for the button to open.';
  if (!consentComplete(value.consent)) return 'Complete the story permission and date before publishing.';
  const incompletePhoto = value.images.findIndex((photo) => !photo.alt.trim() || !consentComplete(photo.consent));
  if (incompletePhoto !== -1) {
    const photo = value.images[incompletePhoto];
    return `Photo ${incompletePhoto + 1} ${!photo.alt.trim()
      ? 'needs a description' : 'needs a completed permission record'} before publishing.`;
  }
  return '';
}

export function readSamplePhoto(file, maxBytes) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) {
    return Promise.reject(new Error('Choose a JPG, PNG, or WebP image under 10 MB.'));
  }
  const url = URL.createObjectURL(file);
  const photo = new Image();
  return new Promise((resolve, reject) => {
    photo.onload = () => {
      try {
        // Resize the sample to keep browser storage practical and strip source metadata.
        const scale = Math.min(1, 1000 / Math.max(photo.naturalWidth, photo.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(photo.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(photo.naturalHeight * scale));
        const context = canvas.getContext('2d');
        context.fillStyle = '#fff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(photo, 0, 0, canvas.width, canvas.height);
        let src = canvas.toDataURL('image/jpeg', .73);
        if (maxBytes && src.length > 23 + Math.floor(maxBytes / 3) * 4) {
          src = canvas.toDataURL('image/jpeg', .48);
          if (src.length > 23 + Math.floor(maxBytes / 3) * 4) {
            throw new Error('This photo is still too large. Choose a smaller photo.');
          }
        }
        resolve({ id: crypto.randomUUID(), src, alt: '', consent: [] });
      } catch {
        reject(new Error('This photo could not be prepared. Choose a smaller image.'));
      }
    };
    photo.onerror = () => reject(new Error('This photo could not be opened. Choose a different image.'));
    photo.src = url;
  }).finally(() => URL.revokeObjectURL(url));
}
