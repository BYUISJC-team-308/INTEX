import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createInquiryRuntimeOptions } from './inquiry-runtime.js';

test('production inquiry intake stays closed without its explicit flag', () => {
  assert.deepEqual(createInquiryRuntimeOptions({}, () => {
    throw new Error('Database should not be opened');
  }), {});
  assert.throws(() => createInquiryRuntimeOptions({ INTEX_ENABLE_INQUIRY_NOTIFICATIONS: 'true' }), /require enabled CRM intake/u);
});

test('notifications require a domain-matched sender and remain opt-in', () => {
  const pool = { query() {}, connect() {} };
  const base = { INTEX_ENABLE_CRM_INTAKE: 'true', INQUIRY_RATE_LIMIT_KEY: 'a'.repeat(32),
    INTEX_ENABLE_INQUIRY_NOTIFICATIONS: 'true', INQUIRY_SENDER_DOMAIN: 'intex.lotholmstead.com',
    INQUIRY_FROM_EMAIL: 'contact@intex.lotholmstead.com', AWS_REGION: 'us-west-2' };
  assert.throws(() => createInquiryRuntimeOptions({ ...base, INQUIRY_FROM_EMAIL: 'lot@gmail.com' }, () => pool), /verified sender domain/u);
  const options = createInquiryRuntimeOptions(base, () => pool, { createTransport: () => ({ async send() {} }) });
  assert.equal(options.crm.notificationsEnabled, true);
  assert.equal(typeof options.inquiryNotifications.outbox.deliverPending, 'function');
});

test('enabled intake requires a strong shared limiter key', () => {
  const pool = { connect() {} };
  assert.throws(() => createInquiryRuntimeOptions({ INTEX_ENABLE_CRM_INTAKE: 'true' }, () => pool), TypeError);
  assert.throws(() => createInquiryRuntimeOptions({
    INTEX_ENABLE_CRM_INTAKE: 'true', INQUIRY_RATE_LIMIT_KEY: 'short',
  }, () => pool), TypeError);
  const options = createInquiryRuntimeOptions({
    INTEX_ENABLE_CRM_INTAKE: 'true', INQUIRY_RATE_LIMIT_KEY: 'a'.repeat(32),
  }, () => pool);
  assert.equal(options.crm.pool, pool);
  assert.equal(options.crm.intakeEnabled, true);
  assert.equal(typeof options.crm.rateLimiter.consume, 'function');
});
