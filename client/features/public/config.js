/**
 * Central configuration for the Solomon Rise & Care Association public site.
 * Keep API endpoints, media URLs, and feature flags here so backend or CDN
 * integration requires changing only this file rather than hunting across components.
 */

// The public endpoint must return only approved, consent-appropriate results.
export const METRICS_ENDPOINT = '/api/public/overview';

export const API_ENDPOINT = '/api/inquiries';

/**
 * Static Home hero backdrop media paths (progressive enhancement only).
 * Set `webm`, `mp4`, and `mp4Small` to empty strings ('') to disable the video
 * completely, or swap these paths to CDN / S3 / CloudFront URLs without touching
 * React components.
 */
export const HERO_VIDEO = {
  webm: '/media/hero.webm',
  mp4: '/media/hero.mp4',
  mp4Small: '/media/hero-sm.mp4',
  // Active still-image fallback (Tier 2): uses the approved Solomon Islands shoreline
  // photo already in the repo until a video-matched frame is dropped into /media/.
  // If this image ever fails to load, the deep navy gradient catches it silently (Tier 3).
  posterWebp: '/assets/about/islands.webp',
  posterJpg: '/assets/about/islands.webp',
};

export const FEATURES = {
  enableMetricCountUp: true,
  enableViewTransitions: true,
};
