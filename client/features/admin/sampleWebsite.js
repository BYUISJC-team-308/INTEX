import { publicRoutes } from '../public/publicRoutes.js';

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

export function consentComplete(consent) {
  const today = new Date();
  const maxDate = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  return consent.length > 0 && consent.every((item) => {
    const date = new Date(item.date + 'T00:00:00Z');
    return item.person.trim() && item.giver.trim() && /^\d{4}-\d{2}-\d{2}$/.test(item.date)
      && item.date <= maxDate && !Number.isNaN(date.getTime())
      && date.toISOString().slice(0, 10) === item.date && (!item.isMinor || item.guardianConfirmed === true);
  });
}

export function contentIssue(value) {
  if (!value) return '';
  if (!value.title.trim() || !value.body.trim()) return 'Enter a title and some text.';
  if (value.linkLabel?.trim() && !Object.hasOwn(publicRoutes, value.linkPage)) return 'Choose a page for the button to open.';
  if (!consentComplete(value.consent)) return 'Complete the story permission and date before publishing.';
  if (value.images.some((photo) => !photo.alt.trim() || !consentComplete(photo.consent))) {
    return 'Add a description and complete permission records for every photo before publishing.';
  }
  return '';
}

export function readSamplePhoto(file) {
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
        resolve({ id: crypto.randomUUID(), src: canvas.toDataURL('image/jpeg', .73), alt: '', consent: [] });
      } catch {
        reject(new Error('This photo could not be prepared. Choose a different image.'));
      }
    };
    photo.onerror = () => reject(new Error('This photo could not be opened. Choose a different image.'));
    photo.src = url;
  }).finally(() => URL.revokeObjectURL(url));
}
