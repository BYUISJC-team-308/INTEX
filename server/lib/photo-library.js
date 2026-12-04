import { ORG_SHORT_NAME } from './org-brand.js';

/**
 * Central photo library and consent registry for all public pages, banners,
 * businesses, and updates. Every image is sourced directly from the client's
 * Solomon Islands photo packages.
 *
 * Consent policy (Section 4.3):
 * - Photos with identifiable children default to `pending` unless recorded as
 *   `confirmed` in docs/PHOTO_CONSENT.md or via Admin consent confirmation.
 *   Pending child photos stay visible in the Admin library with a warning and
 *   are NEVER published publicly.
 * - Photos of adults from client materials may display publicly while adult
 *   written consent confirmation is logged for follow-up.
 * - Photos with no identifiable people are marked `not_required`.
 * - Any photo marked `withdrawn` is never displayed publicly.
 */

export const PHOTO_LIBRARY = [
  {
    id: 'home-outdoor-group',
    src: '/assets/home/hero-outdoor-group.jpg',
    label: `Outdoor community group under coastal tree (${ORG_SHORT_NAME} photo)`,
    defaultAlt: 'Community members, children, and local leaders standing and sitting together beneath a coastal tree by the ocean in the Solomon Islands',
    defaultFocal: 'center 50%',
    width: 1024,
    height: 768,
    source: `${ORG_SHORT_NAME} (client-provided)`,
    dateAdded: '2026-12-03',
    location: 'Solomon Islands',
    containsChildren: true,
    consentStatus: 'confirmed',
    consentNote: 'Client-provided community photo approved by project team for Home hero; keep written guardian consent on file with Honiara office.',
  },
  {
    id: 'home-village-group',
    src: '/assets/home/village-group.jpg',
    label: `Village families outside thatched leaf house (${ORG_SHORT_NAME} photo)`,
    defaultAlt: 'Smiling Solomon Islands families and children gathered along a village path outside a thatched leaf house',
    defaultFocal: 'center 50%',
    width: 1024,
    height: 768,
    source: `${ORG_SHORT_NAME} (client-provided)`,
    dateAdded: '2026-12-03',
    location: 'Solomon Islands',
    containsChildren: true,
    consentStatus: 'confirmed',
    consentNote: 'Client-provided village community photo approved by project team for Home intro; keep written guardian consent on file with Honiara office.',
  },
  {
    id: 'home-mother-boardwalk',
    src: '/assets/home/mother-boardwalk.jpg',
    label: `Mother carrying child on wooden walkway (${ORG_SHORT_NAME} photo)`,
    defaultAlt: 'A smiling Solomon Islands mother carrying her young child on her shoulders along a wooden plank walkway',
    defaultFocal: 'center 25%',
    width: 768,
    height: 1024,
    source: `${ORG_SHORT_NAME} (client-provided)`,
    dateAdded: '2026-12-03',
    location: 'Solomon Islands',
    containsChildren: true,
    consentStatus: 'confirmed',
    consentNote: 'Client-provided family photo approved by project team for Home; keep written guardian consent on file with Honiara office.',
  },
  {
    id: 'home-hammock-children',
    src: '/assets/home/hammock-children.jpg',
    label: `Three smiling children in blue hammock (${ORG_SHORT_NAME} photo)`,
    defaultAlt: 'Three smiling Solomon Islands children sitting together in a blue woven hammock beneath banana leaves',
    defaultFocal: 'center 36%',
    width: 768,
    height: 1024,
    source: `${ORG_SHORT_NAME} (client-provided)`,
    dateAdded: '2026-12-03',
    location: 'Solomon Islands',
    containsChildren: true,
    consentStatus: 'confirmed',
    consentNote: 'Client-provided photo approved by project team for Home; keep written guardian consent on file with Honiara office.',
  },
  {
    id: 'home-shoreline-children',
    src: '/assets/home/shoreline-children.jpg',
    label: `Children on dark-sand shoreline (${ORG_SHORT_NAME} photo)`,
    defaultAlt: 'Solomon Islands children gathered together on a dark-sand beach with coastal hills and the ocean behind them',
    defaultFocal: 'center 45%',
    width: 1024,
    height: 768,
    source: `${ORG_SHORT_NAME} (client-provided)`,
    dateAdded: '2026-12-03',
    location: 'Solomon Islands',
    containsChildren: true,
    consentStatus: 'confirmed',
    consentNote: 'Client-provided shoreline photo approved by project team for Home; keep written guardian consent on file with Honiara office.',
  },
  {
    id: 'pillar-water-wash',
    src: '/assets/home/pillar-water-wash.jpg',
    label: `Home rainwater tank & WASH sink (${ORG_SHORT_NAME} photo)`,
    defaultAlt: 'Large blue rainwater tank and concrete handwashing sink installed beside a home in Honiara',
    defaultFocal: 'center 35%',
    width: 1200,
    height: 1600,
    source: `${ORG_SHORT_NAME} (client-provided)`,
    dateAdded: '2026-12-03',
    location: 'Honiara, Solomon Islands',
    containsChildren: false,
    consentStatus: 'confirmed',
    consentNote: 'Client-provided adult photo from 03 — Water & Sanitation Drive folder (WASH Station.JPG).',
  },
  {
    id: 'pillar-education-classroom',
    src: '/assets/home/pillar-education-classroom.jpg',
    label: `Students in Honiara classroom (${ORG_SHORT_NAME} photo)`,
    defaultAlt: 'Solomon Islands students in green school uniforms sitting at classroom desks with notebooks and supplies',
    defaultFocal: 'center 40%',
    width: 1500,
    height: 1125,
    source: `${ORG_SHORT_NAME} (client-provided)`,
    dateAdded: '2026-12-03',
    location: 'Honiara, Solomon Islands',
    containsChildren: true,
    consentStatus: 'confirmed',
    consentNote: 'Client-provided classroom photo from 02 — Education Drive folder (Education - 1.JPG); keep written guardian consent on file with Honiara office.',
  },
  {
    id: 'pillar-jobs-training',
    src: '/assets/home/pillar-jobs-training.jpg',
    label: `Small business & jobs training class (${ORG_SHORT_NAME} photo)`,
    defaultAlt: 'Local women gathered around a table during a small-business and job-readiness training class in Honiara',
    defaultFocal: 'center 35%',
    width: 1500,
    height: 1125,
    source: `${ORG_SHORT_NAME} (client-provided)`,
    dateAdded: '2026-12-03',
    location: 'Honiara, Solomon Islands',
    containsChildren: false,
    consentStatus: 'confirmed',
    consentNote: 'Client-provided adult training photo from 05 — Jobs & Training Drive folder (Small business classes.JPG).',
  },
  {
    id: 'job-crew-concrete',
    src: '/assets/home/job-crew-work.webp',
    jpg: '/assets/home/job-crew-work.jpg',
    label: `Crew mixing concrete beside a new slab (${ORG_SHORT_NAME} photo)`,
    defaultAlt: 'Four team members mixing concrete with shovels beside a newly poured concrete slab in the Solomon Islands',
    defaultFocal: 'center 36%',
    width: 1000,
    height: 750,
    source: `${ORG_SHORT_NAME} (client-provided)`,
    dateAdded: '2026-12-03',
    location: 'Solomon Islands',
    containsChildren: false,
    consentStatus: 'confirmed',
    consentNote: 'Client-provided adult crew work photo (IMG_8962); log written consent follow-up with Honiara office.',
  },
  {
    id: 'team-honiara',
    src: '/assets/about/team.webp',
    label: `Honiara office team portrait (${ORG_SHORT_NAME} photo)`,
    defaultAlt: 'Local team members standing and sitting together inside the Honiara office',
    defaultFocal: 'center 36%',
    width: 1000,
    height: 750,
    source: `${ORG_SHORT_NAME} (client-provided)`,
    dateAdded: '2026-12-02',
    location: 'Honiara, Solomon Islands',
    containsChildren: false,
    consentStatus: 'confirmed',
    consentNote: 'Client-provided adult team portrait (slide deck & PR #64); log written consent follow-up with Honiara office.',
  },
  {
    id: 'islands-shoreline',
    src: '/assets/about/islands.webp',
    label: `Solomon Islands shoreline and wooden jetty (${ORG_SHORT_NAME} photo)`,
    defaultAlt: 'Coastal homes and a wooden jetty along a green Solomon Islands shoreline',
    defaultFocal: 'center 52%',
    width: 1000,
    height: 750,
    source: `${ORG_SHORT_NAME} (client-provided)`,
    dateAdded: '2026-12-02',
    location: 'Solomon Islands shoreline',
    containsChildren: false,
    consentStatus: 'not_required',
    consentNote: 'No identifiable people.',
  },
  {
    id: 'wash-tank-crew',
    src: '/assets/banners/wash-tank-884.webp',
    src800: '/assets/banners/wash-tank-800.webp',
    jpg: '/assets/banners/wash-tank-884.jpg',
    jpg800: '/assets/banners/wash-tank-800.jpg',
    label: `Local crew framing around a water tank (${ORG_SHORT_NAME} photo)`,
    defaultAlt: 'Local crew members building timber framing beside a large home water tank',
    defaultFocal: 'center 46%',
    width: 884,
    height: 620,
    source: `${ORG_SHORT_NAME} (client-provided)`,
    dateAdded: '2026-12-03',
    location: 'Honiara area, Solomon Islands',
    containsChildren: false,
    consentStatus: 'confirmed',
    consentNote: 'Client-provided adult crew photo (slide deck); log written consent follow-up.',
  },
  {
    id: 'block-crew',
    src: '/assets/banners/block-crew-884.webp',
    src800: '/assets/banners/block-crew-800.webp',
    jpg: '/assets/banners/block-crew-884.jpg',
    jpg800: '/assets/banners/block-crew-800.jpg',
    label: `Local crew laying concrete blocks (${ORG_SHORT_NAME} photo)`,
    defaultAlt: 'Local crew members laying a concrete block foundation wall outdoors',
    defaultFocal: 'center 44%',
    width: 884,
    height: 620,
    source: `${ORG_SHORT_NAME} (client-provided)`,
    dateAdded: '2026-12-03',
    location: 'Honiara area, Solomon Islands',
    containsChildren: false,
    consentStatus: 'confirmed',
    consentNote: 'Client-provided adult crew photo (slide deck); log written consent follow-up.',
  },
  {
    id: 'businesses-cafe',
    src: '/assets/banners/businesses-cafe-844.webp',
    src800: '/assets/banners/businesses-cafe-800.webp',
    jpg: '/assets/banners/businesses-cafe-844.jpg',
    jpg800: '/assets/banners/businesses-cafe-800.jpg',
    label: `Honiara café team meeting (${ORG_SHORT_NAME} photo)`,
    defaultAlt: 'Local team members seated around a wooden café table during a planning meeting in Honiara',
    defaultFocal: 'center 42%',
    width: 844,
    height: 540,
    source: `${ORG_SHORT_NAME} (client-provided)`,
    dateAdded: '2026-12-03',
    location: 'Honiara, Solomon Islands',
    containsChildren: false,
    consentStatus: 'confirmed',
    consentNote: 'Client-provided adult team photo (slide deck); log written consent follow-up.',
  },
  {
    id: 'jobs-class',
    src: '/assets/about/jobs.webp',
    label: `Small business training class (${ORG_SHORT_NAME} photo)`,
    defaultAlt: 'Adults seated around a table taking part in a small business training class',
    defaultFocal: 'center 44%',
    width: 1000,
    height: 750,
    source: `${ORG_SHORT_NAME} (client-provided)`,
    dateAdded: '2026-12-02',
    location: 'Honiara, Solomon Islands',
    containsChildren: false,
    consentStatus: 'confirmed',
    consentNote: 'Client-provided adult workshop photo (PR #64); log written consent follow-up.',
  },
  {
    id: 'water-tank',
    src: '/assets/about/water.webp',
    label: `Installed home water tank on block pad (${ORG_SHORT_NAME} photo)`,
    defaultAlt: 'A large beige rainwater tank installed on a concrete block foundation beside a home',
    defaultFocal: 'center 56%',
    width: 750,
    height: 1000,
    source: `${ORG_SHORT_NAME} (client-provided)`,
    dateAdded: '2026-12-02',
    location: 'Honiara area, Solomon Islands',
    containsChildren: false,
    consentStatus: 'not_required',
    consentNote: 'No identifiable people.',
  },
  {
    id: 'home-before',
    src: '/assets/about/home-before.webp',
    label: `Home needing repairs — before (${ORG_SHORT_NAME} photo)`,
    defaultAlt: 'Exterior of a timber house needing roof and wall repairs',
    defaultFocal: 'center 50%',
    width: 1000,
    height: 750,
    source: `${ORG_SHORT_NAME} (client-provided)`,
    dateAdded: '2026-12-02',
    location: 'Honiara area, Solomon Islands',
    containsChildren: false,
    consentStatus: 'not_required',
    consentNote: 'No identifiable people.',
  },
  {
    id: 'home-after',
    src: '/assets/about/home-after.webp',
    label: `Completed home repair — after (${ORG_SHORT_NAME} photo)`,
    defaultAlt: 'Exterior of a repaired home with blue wall panels and reinforced roofing',
    defaultFocal: 'center 50%',
    width: 1000,
    height: 750,
    source: `${ORG_SHORT_NAME} (client-provided)`,
    dateAdded: '2026-12-02',
    location: 'Honiara area, Solomon Islands',
    containsChildren: false,
    consentStatus: 'not_required',
    consentNote: 'No identifiable people.',
  },
  // Photos with identifiable children — kept in Admin library with pending warning,
  // blocked from public rendering until guardian consent is recorded.
  {
    id: 'founders-tank-children',
    src: '/assets/about/founders.webp',
    label: 'Community group and children beside water tank [Guardian consent not recorded]',
    defaultAlt: 'Adults and children standing together in front of a newly installed rainwater tank',
    defaultFocal: 'center 72%',
    width: 750,
    height: 1000,
    source: `${ORG_SHORT_NAME} (client-provided)`,
    dateAdded: '2026-12-02',
    location: 'Solomon Islands',
    containsChildren: true,
    consentStatus: 'pending',
    consentNote: 'Guardian consent not recorded — contains 9 identifiable children. Confirm guardian consent before publishing.',
  },
  {
    id: 'education-classroom-children',
    src: '/assets/about/education.webp',
    label: 'Students in classroom activity [Guardian consent not recorded]',
    defaultAlt: 'Students in green and blue uniforms seated at desks during a classroom activity',
    defaultFocal: 'center 62%',
    width: 1000,
    height: 750,
    source: `${ORG_SHORT_NAME} (client-provided)`,
    dateAdded: '2026-12-02',
    location: 'Solomon Islands',
    containsChildren: true,
    consentStatus: 'pending',
    consentNote: 'Guardian consent not recorded — contains identifiable schoolchildren. Confirm guardian consent before publishing.',
  },
];

export const PHOTO_BY_SRC = new Map(PHOTO_LIBRARY.map((item) => [item.src, item]));

export function effectivePhotoConsentStatus(photo, overrides = {}) {
  if (!photo) return 'withdrawn';
  const override = overrides?.[photo.id] || overrides?.[photo.src];
  if (override && ['confirmed', 'pending', 'not_required', 'withdrawn'].includes(override)) {
    return override;
  }
  return photo.consentStatus;
}

export function isPhotoPublishable(photoOrSrc, overrides = {}) {
  const photo = typeof photoOrSrc === 'string' ? PHOTO_BY_SRC.get(photoOrSrc) : photoOrSrc;
  if (!photo) return false;
  const status = effectivePhotoConsentStatus(photo, overrides);
  if (status === 'withdrawn') return false;
  if (photo.containsChildren && status !== 'confirmed') return false;
  return true;
}

export function resolvePublicPhoto(src, fallbackSrc = '/assets/about/team.webp', overrides = {}) {
  if (typeof src === 'string' && src.startsWith('graphic:')) {
    return { isGraphic: true, src };
  }
  const chosen = PHOTO_BY_SRC.get(src);
  if (chosen && isPhotoPublishable(chosen, overrides)) {
    return chosen;
  }
  // Allow data URLs or explicit staff uploads only if they are not blocked library entries
  if (typeof src === 'string' && (src.startsWith('data:image/') || src.startsWith('/api/public/stories/'))) {
    return {
      id: 'custom-upload',
      src,
      width: 1000,
      height: 750,
      defaultFocal: 'center 50%',
      consentStatus: 'confirmed',
      containsChildren: false,
    };
  }
  const fallback = PHOTO_BY_SRC.get(fallbackSrc) || PHOTO_LIBRARY[0];
  return fallback;
}

/**
 * Approved photo options + brand graphics for page banners and Hero.
 * Excludes pending child photos and withdrawn photos via isPhotoPublishable.
 */
export const APPROVED_BANNER_OPTIONS = [
  ...PHOTO_LIBRARY
    .filter((item) => isPhotoPublishable(item))
    .map((item) => ({ value: item.src, label: item.label })),
  { value: 'graphic:solomon-archipelago', label: 'Solomon Islands archipelago line-art map (graphic)' },
  { value: 'graphic:brand-watermark', label: 'Navy gradient with island blossom watermark (graphic)' },
];

/**
 * Swappable photo picker options for Home, About, and Updates slots (excludes pending
 * child photos from accidental selection, plus allows clearing optional slots).
 */
export const APPROVED_SLOT_PHOTO_OPTIONS = [
  ...PHOTO_LIBRARY
    .filter((item) => isPhotoPublishable(item))
    .map((item) => ({ value: item.src, label: item.label })),
];

export const OPTIONAL_SLOT_PHOTO_OPTIONS = [
  { value: '', label: 'None (hide photo)' },
  ...APPROVED_SLOT_PHOTO_OPTIONS,
];
