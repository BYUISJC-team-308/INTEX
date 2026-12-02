// Only this projection may be passed to a future inquiry-assistance provider.
// It deliberately excludes messages, names, contact details, photos, locations,
// and all nested source data. No provider is configured by this module.
const INQUIRY_TYPES = new Set(['donor', 'funder', 'university', 'business', 'volunteer/mentor', 'other']);
const PILLARS = new Set(['Education', 'Basic Human Needs', 'Job Creation']);
const SUPPORT_TYPES = new Set(['funding', 'student projects', 'mentoring', 'expertise', 'in-kind']);

function categories(values, allowed, name) {
  if (!Array.isArray(values) || values.length > allowed.size
    || values.some((value) => typeof value !== 'string' || !allowed.has(value))
    || new Set(values).size !== values.length) {
    throw new TypeError(`${name} must contain only distinct approved labels`);
  }
  return Object.freeze([...values]);
}

export function sanitizeInquiryForAi(record) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    throw new TypeError('A persisted inquiry record is required');
  }
  // Contact permission is not AI permission. A future adapter must obtain this
  // separate approval from trusted storage, never from a public form payload.
  const consent = record.aiUseConsent;
  if (record.contactConsent !== true || consent?.scope !== 'inquiry_assistance'
    || typeof consent.grantedAt !== 'string' || !Number.isFinite(Date.parse(consent.grantedAt))
    || consent.withdrawnAt != null) {
    throw new TypeError('Current contact and AI-use consent are required');
  }
  if (!INQUIRY_TYPES.has(record.inquiryType)) {
    throw new TypeError('Inquiry type must be an approved label');
  }
  return Object.freeze({
    schema: 'inquiry_assistance_v1',
    inquiryType: record.inquiryType,
    pillars: categories(record.pillars ?? [], PILLARS, 'Pillars'),
    supportTypes: categories(record.supportTypes ?? [], SUPPORT_TYPES, 'Support types'),
  });
}
