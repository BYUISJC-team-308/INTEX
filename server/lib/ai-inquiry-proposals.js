import { sanitizeInquiryForAi } from './ai-inquiry-input.js';

const TYPES = new Set(['donor', 'funder', 'university', 'business', 'volunteer/mentor', 'other']);
const PILLARS = new Set(['Education', 'Basic Human Needs', 'Job Creation']);
const VALUE_HINTS = new Set(['amount-stated', 'in-kind', 'interest', 'not-applicable', 'unknown']);
const OWNER_QUEUES = new Set(['fundraising', 'partnerships', 'field', 'general', 'spam-review']);
const ID = /^[A-Za-z0-9_-]{1,128}$/;

function labels(values, allowed) {
  if (!Array.isArray(values) || values.length > allowed.size
    || values.some((value) => !allowed.has(value)) || new Set(values).size !== values.length) {
    throw new TypeError('Suggestion contains unsupported labels');
  }
  return Object.freeze([...values]);
}

// A future server adapter may pass a model response here only after sending
// sanitizeInquiryForAi(record) to an approved provider. This module does not
// call a provider, save a record, assign a contact, or expose a route.
export function prepareTriageProposal(record, response) {
  const input = sanitizeInquiryForAi(record);
  if (!response || typeof response !== 'object' || Array.isArray(response)
    || !TYPES.has(response.type) || !VALUE_HINTS.has(response.valueHint)
    || typeof response.spam !== 'boolean' || !OWNER_QUEUES.has(response.ownerQueue)) {
    throw new TypeError('A bounded triage response is required');
  }
  return Object.freeze({
    source: 'ai', status: 'pending_review', inputSchema: input.schema,
    type: response.type, pillars: labels(response.pillars, PILLARS),
    valueHint: response.valueHint, spam: response.spam, ownerQueue: response.ownerQueue,
  });
}

// The text is a private, unapproved model response. A future CRM route must
// persist it as a draft, recheck consent, require a verified reviewer through
// C7, and still enforce the real send gate. No send or publish exists here.
export function prepareReplyDraft(record, response, { id, revision } = {}) {
  sanitizeInquiryForAi(record);
  if (!response || typeof response !== 'object' || Array.isArray(response)
    || !ID.test(id ?? '') || !Number.isSafeInteger(revision) || revision < 1
    || typeof response.text !== 'string' || !response.text.trim()
    || response.text.length > 2000 || response.text.includes('\0')
    || /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/iu.test(response.text)
    || /\b(?:https?:\/\/|www\.)/iu.test(response.text)) {
    throw new TypeError('A bounded, private reply draft is required');
  }
  return Object.freeze({
    id, revision, kind: 'inquiry_reply', source: 'ai',
    status: 'pending_review', text: response.text.trim(),
  });
}
