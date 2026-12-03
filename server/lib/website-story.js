import { Buffer } from 'node:buffer';
import { consentComplete } from './story-consent.js';
import { postDestinations } from './website-post-destinations.js';

const pages = new Set(['home', 'about', 'work', 'contact', 'businesses', 'university', 'accountability', 'privacy', 'credits']);
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const jpegPrefix = 'data:image/jpeg;base64,';
const maxPhotoBytes = 180_000;
const demoPhoto = /^\/assets\/stories\/demo-covers\.jpg#(tank|school|workshop|garden)$/;

export const isStoryId = (id) => typeof id === 'string' && uuid.test(id);

const stringField = (value, limit) => typeof value === 'string' && value.length <= limit && !value.includes('\0');

function normalizePermissions(records) {
  if (!Array.isArray(records) || records.length > 20) return null;
  const normalized = [];
  for (const record of records) {
    if (!record || !isStoryId(record.id) || !stringField(record.person, 160) || !stringField(record.giver, 160)
      || !stringField(record.date, 10) || typeof record.isMinor !== 'boolean'
      || typeof record.guardianConfirmed !== 'boolean') return null;
    const { id, person, giver, date, isMinor, guardianConfirmed } = record;
    normalized.push({ id, person: person.trim(), giver: giver.trim(), date, isMinor, guardianConfirmed });
  }
  return normalized;
}

export function storyPhotoBytes(src) {
  if (typeof src !== 'string' || !src.startsWith(jpegPrefix) || src.length > jpegPrefix.length + maxPhotoBytes * 4 / 3) return null;
  const encoded = src.slice(jpegPrefix.length);
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded) || encoded.length % 4 !== 0) return null;
  const bytes = Buffer.from(encoded, 'base64');
  return bytes.length <= maxPhotoBytes && bytes.length >= 5 && bytes[0] === 0xff && bytes[1] === 0xd8
    && bytes[2] === 0xff && bytes.at(-2) === 0xff && bytes.at(-1) === 0xd9 ? bytes : null;
}

export function normalizeStory(value) {
  if (!value || !stringField(value.title, 120) || !stringField(value.body, 16_000)
    || !stringField(value.location ?? '', 120) || !stringField(value.beneficiaries ?? '', 160)
    || !stringField(value.linkLabel ?? '', 100) || !stringField(value.linkPage ?? '', 20)
    || (value.sourceReportId != null && (!Number.isSafeInteger(value.sourceReportId) || value.sourceReportId <= 0))
    || !Array.isArray(value.images) || value.images.length > 3) return null;
  const destination = value.destination ?? 'blog';
  if (typeof destination !== 'string' || !Object.hasOwn(postDestinations, destination)
    || (destination !== 'blog' && value.sourceReportId != null)
    || !stringField(value.rubric ?? '', 6000)) return null;
  const consent = normalizePermissions(value.consent);
  if (!consent) return null;
  const images = [];
  for (const image of value.images) {
    if (!image || !isStoryId(image.id) || !stringField(image.alt, 180)
      || images.some(({ id }) => id === image.id)) return null;
    const example = value.demo === true && typeof image.src === 'string' ? demoPhoto.exec(image.src) : null;
    if (!example && !storyPhotoBytes(image.src)) return null;
    const permissions = normalizePermissions(image.consent);
    if (!permissions) return null;
    images.push({ id: image.id, src: image.src, alt: image.alt.trim(), consent: permissions,
      ...(example ? { crop: example[1] } : {}) });
  }
  return { title: value.title.trim(), body: value.body.trim(), location: (value.location ?? '').trim(),
    beneficiaries: (value.beneficiaries ?? '').trim(), linkLabel: (value.linkLabel ?? '').trim(),
    linkPage: value.linkPage ?? '', consent, images, destination,
    ...(destination === 'university' && { rubric: (value.rubric ?? '').trim() }),
    ...(value.demo === true && { demo: true }),
    ...(value.sourceReportId != null && { sourceReportId: value.sourceReportId }) };
}

export function storyPublicationIssue(story) {
  if (!story?.title || !story.body) return 'Enter a title and some text.';
  if (story.destination === 'university' && !story.rubric?.trim()) return 'Add an evaluation rubric before publishing this problem.';
  if (story.sourceReportId) return 'Report-linked stories need a separate consent review before shared publication.';
  if (story.linkLabel && !pages.has(story.linkPage)) return 'Choose a page for the button to open.';
  if (!consentComplete(story.consent)) return 'Complete the story permission and date before publishing.';
  if (story.images.some((photo) => !photo.alt || !consentComplete(photo.consent))) {
    return 'Add a description and complete permission records for every photo.';
  }
  return '';
}
