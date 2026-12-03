import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  computeLoopFadeState,
  selectHeroVideoSources,
  shouldLoadHeroVideo,
} from './useHeroVideo.js';

const SAMPLE_CONFIG = {
  webm: '/media/hero.webm',
  mp4: '/media/hero.mp4',
  mp4Small: '/media/hero-sm.mp4',
  posterWebp: '/media/hero-poster.webp',
  posterJpg: '/media/hero-poster.jpg',
};

test('shouldLoadHeroVideo blocks video for reduced motion, Save-Data, slow connections, user pause, or empty config', () => {
  assert.equal(
    shouldLoadHeroVideo({ config: SAMPLE_CONFIG, reducedMotion: true, connection: null, userPaused: false }),
    false
  );
  assert.equal(
    shouldLoadHeroVideo({ config: SAMPLE_CONFIG, reducedMotion: false, connection: { saveData: true, effectiveType: '4g' }, userPaused: false }),
    false
  );
  for (const effectiveType of ['slow-2g', '2g', '3g']) {
    assert.equal(
      shouldLoadHeroVideo({ config: SAMPLE_CONFIG, reducedMotion: false, connection: { saveData: false, effectiveType }, userPaused: false }),
      false
    );
  }
  assert.equal(
    shouldLoadHeroVideo({ config: SAMPLE_CONFIG, reducedMotion: false, connection: { effectiveType: '4g' }, userPaused: true }),
    false
  );
  assert.equal(
    shouldLoadHeroVideo({
      config: { webm: '', mp4: '', mp4Small: '', posterWebp: '/media/hero-poster.webp' },
      reducedMotion: false,
      connection: { effectiveType: '4g' },
      userPaused: false,
    }),
    false
  );
  // Proceeds when conditions are good or Network Information API is unavailable
  assert.equal(
    shouldLoadHeroVideo({ config: SAMPLE_CONFIG, reducedMotion: false, connection: { saveData: false, effectiveType: '4g' }, userPaused: false }),
    true
  );
  assert.equal(
    shouldLoadHeroVideo({ config: SAMPLE_CONFIG, reducedMotion: false, connection: null, userPaused: false }),
    true
  );
});

test('selectHeroVideoSources picks 480p on <=640px screens and WebM-then-MP4 on larger screens', () => {
  assert.deepEqual(
    selectHeroVideoSources({ config: SAMPLE_CONFIG, viewportWidth: 360, canPlayWebm: true }),
    [{ src: '/media/hero-sm.mp4', type: 'video/mp4' }]
  );
  assert.deepEqual(
    selectHeroVideoSources({ config: SAMPLE_CONFIG, viewportWidth: 1280, canPlayWebm: true }),
    [
      { src: '/media/hero.webm', type: 'video/webm; codecs="vp9"' },
      { src: '/media/hero.mp4', type: 'video/mp4' },
    ]
  );
  assert.deepEqual(
    selectHeroVideoSources({ config: SAMPLE_CONFIG, viewportWidth: 1280, canPlayWebm: false }),
    [{ src: '/media/hero.mp4', type: 'video/mp4' }]
  );
});

test('computeLoopFadeState uses the loop fade window, fades back in at start, and guards NaN/Infinity/pause', () => {
  assert.equal(computeLoopFadeState({ currentTime: 10, duration: Number.NaN, wasFading: false, isPaused: false }), false);
  assert.equal(computeLoopFadeState({ currentTime: 10, duration: Number.POSITIVE_INFINITY, wasFading: false, isPaused: false }), false);
  assert.equal(computeLoopFadeState({ currentTime: 1.5, duration: 2.0, wasFading: false, isPaused: false }), false);

  assert.equal(computeLoopFadeState({ currentTime: 10.0, duration: 60.0, wasFading: false, isPaused: false }), false);
  assert.equal(computeLoopFadeState({ currentTime: 58.79, duration: 60.0, wasFading: false, isPaused: false }), false);
  assert.equal(computeLoopFadeState({ currentTime: 58.8, duration: 60.0, wasFading: false, isPaused: false }), true);
  assert.equal(computeLoopFadeState({ currentTime: 59.1, duration: 60.0, wasFading: false, isPaused: false }), true);
  // Preserves fading state right before restart
  assert.equal(computeLoopFadeState({ currentTime: 59.8, duration: 60.0, wasFading: true, isPaused: false }), true);
  // Clears fade right after looping back to start
  assert.equal(computeLoopFadeState({ currentTime: 0.15, duration: 60.0, wasFading: true, isPaused: false }), false);
  assert.equal(computeLoopFadeState({ currentTime: 1.1, duration: 60.0, wasFading: true, isPaused: false }), false);
  assert.equal(computeLoopFadeState({ currentTime: 1.3, duration: 60.0, wasFading: true, isPaused: false }), true);
  // Freezes state when paused
  assert.equal(computeLoopFadeState({ currentTime: 59.5, duration: 60.0, wasFading: false, isPaused: true }), false);
  assert.equal(computeLoopFadeState({ currentTime: 0.1, duration: 60.0, wasFading: true, isPaused: true }), true);
});
