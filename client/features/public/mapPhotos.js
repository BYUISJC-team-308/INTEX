import { PHOTO_LIBRARY, isPhotoPublishable } from '../../../server/lib/photo-library.js';

const photoIdsByPillar = new Map([
  ['Basic Human Needs', 'water-tank'],
  ['Education', 'pillar-education-classroom'],
  ['Job Creation', 'pillar-jobs-training'],
]);

const photosById = new Map(PHOTO_LIBRARY.map((photo) => [photo.id, photo]));

// These are presentation examples from the client's approved photo library,
// never evidence for the selected report. A report's own approved photo wins.
export function illustrativeMapPhoto(marker) {
  if (!marker || marker.photoUrl || marker.isBaseMarker) return null;
  const photoId = marker.pillars?.map((pillar) => photoIdsByPillar.get(pillar)).find(Boolean);
  const photo = photosById.get(photoId);
  if (!photo || !isPhotoPublishable(photo)) return null;
  return {
    src: photo.src,
    alt: photo.defaultAlt,
    location: photo.location,
  };
}
