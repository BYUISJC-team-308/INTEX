import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sanitizeInquiryForAi } from './ai-inquiry-input.js';

const safe = {
  contactConsent: true,
  aiUseConsent: { scope: 'inquiry_assistance', grantedAt: '2026-12-02T18:00:00Z', withdrawnAt: null },
  inquiryType: 'donor',
  pillars: ['Education'],
  supportTypes: ['funding'],
};

test('only fixed category labels leave the sanitizer, even with nested private data', () => {
  const result = sanitizeInquiryForAi({
    ...safe,
    message: 'My child Jane needs treatment; call me at 555-1234.',
    email: 'jane@example.test',
    beneficiary: { name: 'Jane', preciseLocation: '-9.433,159.95' },
    photos: [{ consentRecorded: false, data: 'data:image/jpeg;base64,PRIVATE_IMAGE' }],
  });
  assert.deepEqual(result, {
    schema: 'inquiry_assistance_v1', inquiryType: 'donor',
    pillars: ['Education'], supportTypes: ['funding'],
  });
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.pillars), true);
  assert.doesNotMatch(JSON.stringify(result), /Jane|555-1234|jane@|PRIVATE_IMAGE|159\.95/);
});

test('missing, withdrawn, or contact-only consent blocks projection', () => {
  assert.throws(() => sanitizeInquiryForAi({ ...safe, aiUseConsent: undefined }), /AI-use consent/);
  assert.throws(() => sanitizeInquiryForAi({ ...safe, contactConsent: false }), /AI-use consent/);
  assert.throws(() => sanitizeInquiryForAi({ ...safe,
    aiUseConsent: { ...safe.aiUseConsent, withdrawnAt: '2026-12-03T00:00:00Z' } }), /AI-use consent/);
  assert.throws(() => sanitizeInquiryForAi({ ...safe,
    aiUseConsent: { ...safe.aiUseConsent, scope: 'newsletter' } }), /AI-use consent/);
});

test('free text and unknown categories cannot enter the provider shape', () => {
  assert.throws(() => sanitizeInquiryForAi({ ...safe, inquiryType: 'Jane needs aid' }), /approved label/);
  assert.throws(() => sanitizeInquiryForAi({ ...safe, pillars: ['Jane at home'] }), /approved labels/);
  assert.throws(() => sanitizeInquiryForAi({ ...safe, supportTypes: ['funding', 'funding'] }), /distinct approved labels/);
  assert.throws(() => sanitizeInquiryForAi({ ...safe, supportTypes: 'funding' }), /approved labels/);
});
