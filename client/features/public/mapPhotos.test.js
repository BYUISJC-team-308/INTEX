import assert from 'node:assert/strict';
import { test } from 'node:test';
import { illustrativeMapPhoto } from './mapPhotos.js';

test('map uses a clearly illustrative, publishable program photo when a report has no photo', () => {
  const photo = illustrativeMapPhoto({ pillars: ['Basic Human Needs'], photoUrl: null });
  assert.equal(photo.src, '/assets/about/water.webp');
  assert.match(photo.alt, /rainwater tank/i);
  assert.match(photo.location, /Solomon Islands/i);
});

test('real report photos and base markers never receive an illustrative replacement', () => {
  assert.equal(illustrativeMapPhoto({
    pillars: ['Education'], photoUrl: '/media/public/field-reports/1/photos/2.jpg',
  }), null);
  assert.equal(illustrativeMapPhoto({ pillars: ['Education'], isBaseMarker: true }), null);
  assert.equal(illustrativeMapPhoto({ pillars: ['Unknown'] }), null);
});
