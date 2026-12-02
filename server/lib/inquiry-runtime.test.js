import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createInquiryRuntimeOptions } from './inquiry-runtime.js';

test('production inquiry intake stays closed without its explicit flag', () => {
  assert.deepEqual(createInquiryRuntimeOptions({}, () => {
    throw new Error('Database should not be opened');
  }), {});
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
