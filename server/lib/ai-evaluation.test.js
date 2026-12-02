import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { scoreInquiryPredictions, validateEvaluationCases } from './ai-evaluation.js';

const cases = JSON.parse(readFileSync(new URL('../../docs/ai-evaluation/cases.json', import.meta.url), 'utf8'));

test('C9 fixture has 30 wholly synthetic labeled inquiries and no contact strings', () => {
  assert.equal(cases.length, 30);
  assert.equal(validateEvaluationCases(cases), true);
  assert.equal(cases.filter((item) => item.expected.spam).length, 2);
  assert.deepEqual(new Set(cases.map((item) => item.expected.type)),
    new Set(['donor', 'funder', 'university', 'business', 'volunteer/mentor', 'other']));
});

test('C9 reports field coverage separately from accuracy and exposes spam misses', () => {
  const predictions = [
    { id: 'C9-001', type: 'donor', pillars: ['Education'], valueHint: 'amount-stated', spam: false, ownerQueue: 'fundraising' },
    { id: 'C9-026', type: 'other', pillars: [], valueHint: 'not-applicable', spam: false, ownerQueue: 'general' },
  ];
  const result = scoreInquiryPredictions(cases, predictions);
  assert.equal(result.caseCount, 30);
  assert.equal(result.predictionCount, 2);
  assert.equal(result.fields.type.correct, 2);
  assert.equal(result.fields.type.attempted, 2);
  assert.equal(result.fields.type.coverage, 2 / 30);
  assert.equal(result.fields.ownerQueue.correct, 1);
  assert.equal(result.spamConfusion.falseNegative, 1);
  assert.equal(result.spamConfusion.unscored, 28);
});

test('C9 rejects duplicate, unknown, and privacy-bearing prediction fields', () => {
  assert.throws(() => scoreInquiryPredictions(cases, [{ id: 'C9-001' }, { id: 'C9-001' }]), /unique known IDs/);
  assert.throws(() => scoreInquiryPredictions(cases, [{ id: 'unknown' }]), /unique known IDs/);
  assert.throws(() => scoreInquiryPredictions(cases, [{ id: 'C9-001', email: 'private@example.test' }]), /allowlisted labels/);
  assert.throws(() => validateEvaluationCases(cases.map((item, index) => index ? item : { ...item, message: 'Contact someone@example.test about supplies.' })), /fixture ID/);
});
