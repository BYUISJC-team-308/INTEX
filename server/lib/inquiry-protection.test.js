import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  normalizeInquiryEmail, normalizeInquiryRetryKey, rateWindowDecision,
} from './inquiry-protection.js';

test('normalizes repeat email for contact identity without provider-specific alias folding', () => {
  assert.equal(normalizeInquiryEmail('  LOT.Example+One@Example.COM  '), 'lot.example+one@example.com');
  assert.equal(normalizeInquiryEmail('lot.example+one@example.com'), 'lot.example+one@example.com');
  assert.notEqual(normalizeInquiryEmail('lot.example+one@example.com'), normalizeInquiryEmail('lotexample@example.com'));
  assert.notEqual(normalizeInquiryEmail('lot.example+one@example.com'), normalizeInquiryEmail('lot.example@example.com'));
  for (const bad of ['', 'a@', '@example.com', 'a@@example.com', 'a b@example.com', 'a@-example.com', 'a@example..com', 'a..b@example.com']) {
    assert.equal(normalizeInquiryEmail(bad), null, bad);
  }
});

test('uses a distinct retry key for each inquiry, independent of contact email', () => {
  const contact = normalizeInquiryEmail('Person@Example.com');
  const first = normalizeInquiryRetryKey('f47ac10b-58cc-4372-a567-0e02b2c3d479');
  const second = normalizeInquiryRetryKey('a58c6284-a866-4edf-a5d7-5e17c798a549');
  assert.equal(contact, 'person@example.com');
  assert.notEqual(first, second);
  assert.equal(normalizeInquiryRetryKey(first), first);
  assert.equal(normalizeInquiryRetryKey('short'), null);
});

test('sliding window blocks a burst and recovers after the window', () => {
  const now = 100_000;
  assert.deepEqual(rateWindowDecision([now - 59_000, now - 1_000], now, { maxAttempts: 2 }), {
    allowed: false, retryAfterMs: 1_000,
  });
  assert.deepEqual(rateWindowDecision([now - 60_000, now - 1_000], now, { maxAttempts: 2 }), {
    allowed: true, retryAfterMs: 0,
  });
  assert.deepEqual(rateWindowDecision([now - 59_000, now - 58_000, now - 1_000], now, { maxAttempts: 2 }), {
    allowed: false, retryAfterMs: 2_000,
  });
});
