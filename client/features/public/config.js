/**
 * Central configuration for the Solomon Rise & Care Association public site.
 * Keep API endpoints and feature flags here so backend integration requires
 * changing only this file rather than hunting across page components.
 */

// The public endpoint must return only approved, consent-appropriate results.
export const METRICS_ENDPOINT = '/api/public/overview';

export const API_ENDPOINT = '/api/inquiries';

export const FEATURES = {
  enableMetricCountUp: true,
  enableViewTransitions: true,
};
