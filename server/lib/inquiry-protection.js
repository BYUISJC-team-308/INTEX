import { domainToASCII } from 'node:url';

// Contact identity only. Keep inquiry identity separate so repeat messages survive.
export function normalizeInquiryEmail(value) {
  if (typeof value !== 'string') return null;
  const email = value.trim().normalize('NFC');
  if (email.length > 254 || /[\s\x00-\x1f\x7f]/u.test(email)) return null;
  const parts = email.split('@');
  if (parts.length !== 2) return null;
  const [local, rawDomain] = parts;
  if (!local || local.length > 64 || local.startsWith('.') || local.endsWith('.') || local.includes('..')) return null;
  const domain = domainToASCII(rawDomain).toLowerCase();
  if (!domain || domain.length > 253 || !domain.includes('.')) return null;
  if (!domain.split('.').every((label) => label.length > 0 && label.length <= 63
    && /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/u.test(label))) return null;
  return `${local.toLowerCase()}@${domain}`;
}

// A retry key identifies one submission, not one contact or one email address.
export function normalizeInquiryRetryKey(value) {
  if (typeof value !== 'string') return null;
  const key = value.trim();
  return /^[A-Za-z0-9_-]{16,128}$/u.test(key) ? key : null;
}

// Pure sliding-window decision. Production must atomically count in a shared store.
export function rateWindowDecision(previousAttempts, now, { windowMs = 60_000, maxAttempts = 5 } = {}) {
  if (!Array.isArray(previousAttempts) || !Number.isFinite(now)
    || !Number.isInteger(windowMs) || windowMs < 1
    || !Number.isInteger(maxAttempts) || maxAttempts < 1) {
    throw new TypeError('Invalid rate window input');
  }
  const recent = previousAttempts.filter((time) => Number.isFinite(time)
    && time > now - windowMs && time <= now).sort((a, b) => a - b);
  if (recent.length < maxAttempts) return { allowed: true, retryAfterMs: 0 };
  return { allowed: false, retryAfterMs: Math.max(1, recent[recent.length - maxAttempts] + windowMs - now) };
}
