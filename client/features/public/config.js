/**
 * Central configuration for the Solomon Rise & Care Association public site.
 * Keep API endpoints and feature flags here so backend integration requires
 * changing only this file rather than hunting across page components.
 */

// The public endpoint must return only approved, consent-appropriate results.
export const METRICS_ENDPOINT = '/api/public/overview';

// DB-HOOK: Real inquiry submissions will POST snake_case JSON to the Express/PostgreSQL
// inquiries route (see docs/INQUIRY_PROTECTION_CONTRACT.md when merged).
export const API_ENDPOINT = '/api/inquiries';

// Mock mode lets the team demonstrate full form UX (loading, success, failure, retry)
// before the PostgreSQL inquiries endpoint is live. Flip to false once backend is wired.
export const USE_MOCK_API = true;

export const FEATURES = {
  enableMetricCountUp: true,
  enableViewTransitions: true,
};

export const SITE_META = {
  organization: 'Solomon Rise & Care Association',
  shortName: 'SR&C',
  missionVerbatim:
    'Uplift families in the Solomon Islands by bridging the gap between need and opportunity, with dignity, faith and self-reliance.',
  establishedYear: 2025,
  location: 'Solomon Islands · Honiara',
};
