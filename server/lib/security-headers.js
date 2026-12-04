/**
 * Express security headers middleware for public, admin, and field routes.
 *
 * - Behind Elastic Beanstalk / ALB, relies on `trust proxy` + `X-Forwarded-Proto`.
 * - HSTS omits `includeSubDomains` and `preload` because the class hostname is shared.
 * - Permissions-Policy grants geolocation only to the field app (`/field`), never public/admin.
 * - Admin, reviewer, and field routes emit `X-Robots-Tag: noindex, nofollow` so robots do not index them.
 * - `/admin/content-preview` allows same-origin framing so the Website Content preview iframe works;
 *   every other route sends `X-Frame-Options: DENY` and `frame-ancestors 'none'`.
 */

const INTERNAL_NOINDEX_PREFIXES = [
  '/admin',
  '/review',
  '/field',
  '/api/admin',
  '/api/field',
  '/api/auth',
  '/api/staff',
];

function matchesPrefix(pathname, prefix) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

function isHttpsRequest(req) {
  if (req.secure) return true;
  const forwarded = req.headers?.['x-forwarded-proto'];
  if (typeof forwarded === 'string') {
    return forwarded.split(',')[0].trim().toLowerCase() === 'https';
  }
  return false;
}

export function buildContentSecurityPolicy({ allowSameOriginFrame = false } = {}) {
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https://tile.openstreetmap.org",
    "media-src 'self'",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-src 'self'",
    allowSameOriginFrame ? "frame-ancestors 'self'" : "frame-ancestors 'none'",
  ].join('; ');
}

export function createSecurityHeadersMiddleware({ enforceCsp = false } = {}) {
  return function securityHeaders(req, res, next) {
    const pathname = req.path || '/';
    const isPreviewFrame = pathname === '/admin/content-preview';
    const isFieldRoute = matchesPrefix(pathname, '/field');
    const isInternalRoute = INTERNAL_NOINDEX_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix));

    res.set('X-Content-Type-Options', 'nosniff');
    res.set('X-Frame-Options', isPreviewFrame ? 'SAMEORIGIN' : 'DENY');
    res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.set(
      'Permissions-Policy',
      isFieldRoute
        ? 'camera=(), microphone=(), payment=(), geolocation=(self)'
        : 'camera=(), microphone=(), payment=(), geolocation=()'
    );

    if (isHttpsRequest(req)) {
      res.set('Strict-Transport-Security', 'max-age=15552000');
    }

    if (isInternalRoute) {
      res.set('X-Robots-Tag', 'noindex, nofollow');
    }

    const cspValue = buildContentSecurityPolicy({ allowSameOriginFrame: isPreviewFrame });
    res.set(
      enforceCsp ? 'Content-Security-Policy' : 'Content-Security-Policy-Report-Only',
      cspValue
    );

    next();
  };
}
