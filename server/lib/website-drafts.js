import { editablePublicContent } from './website-fields.js';
import { consentComplete } from './story-consent.js';
import { websiteValueIssue } from './website-value.js';

export const legacyPageDraftId = 'legacy-page-draft';

export function mergeDraftChanges(drafts) {
  const merged = {};
  for (const { changes } of drafts) {
    for (const [id, entry] of Object.entries(changes)) {
      if (Object.hasOwn(merged, id) && merged[id].value !== entry.value) return null;
      merged[id] = entry;
    }
  }
  return merged;
}

export function pagePhotoUpload(value) {
  return value.length <= 180023 && /^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+={0,2}$/.test(value);
}

export function namedPageDraftIssue({ name, page, section, changes }) {
  if (typeof name !== 'string' || !name.trim() || name.length > 100 || /[\u0000-\u001f]/.test(name)) {
    return 'Enter a draft name of up to 100 characters.';
  }
  const fields = Object.hasOwn(editablePublicContent, page) && editablePublicContent[page];
  if (!fields || !Object.hasOwn(fields, section) || !changes || Array.isArray(changes) || typeof changes !== 'object') {
    return 'Choose a valid page section.';
  }
  const entries = Object.entries(changes);
  if (!entries.length || entries.length > fields[section].length) return 'Add a change to save a draft.';
  for (const [id, entry] of entries) {
    const field = fields[section].find((item) => item.id === id);
    const value = entry?.value;
    if (!field || typeof value !== 'string' || value.includes('\0')) return 'A draft field is invalid.';
    if (field.kind === 'photo') {
      if (value === field.value) continue;
      if (!pagePhotoUpload(value)) return 'Upload a JPEG, PNG, or WebP using the image picker.';
      const permission = entry.permission;
      if (!permission || typeof permission.person !== 'string' || typeof permission.giver !== 'string'
        || typeof permission.date !== 'string' || typeof permission.isMinor !== 'boolean'
        || typeof permission.guardianConfirmed !== 'boolean' || permission.person.length > 200
        || permission.giver.length > 200 || !consentComplete([permission])) {
        return 'Record photo permission and a date before saving this draft.';
      }
    } else if (value.length > 4000 || websiteValueIssue(field, value)) {
      return websiteValueIssue(field, value) || 'Keep each text field under 4,000 characters.';
    }
  }
  return '';
}
