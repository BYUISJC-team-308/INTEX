import assert from 'node:assert/strict';
import test from 'node:test';
import {
  REVIEWER_ACCESS_EXPIRES_AT,
  REVIEWER_PASSWORD,
  REVIEWER_USERNAME,
  reviewerAccessAvailable,
  validReviewerCredentials,
} from './reviewerAccess.js';

test('temporary reviewer login expires closed and accepts only the presentation credentials', () => {
  const expiry = Date.parse(REVIEWER_ACCESS_EXPIRES_AT);
  assert.equal(reviewerAccessAvailable(expiry - 1), true);
  assert.equal(reviewerAccessAvailable(expiry), false);
  assert.equal(reviewerAccessAvailable(expiry + 1), false);
  assert.equal(validReviewerCredentials(REVIEWER_USERNAME, REVIEWER_PASSWORD, expiry - 1), true);
  assert.equal(validReviewerCredentials('admin', REVIEWER_PASSWORD, expiry - 1), false);
  assert.equal(validReviewerCredentials(REVIEWER_USERNAME, 'wrong', expiry - 1), false);
  assert.equal(validReviewerCredentials(REVIEWER_USERNAME, REVIEWER_PASSWORD, expiry), false);
});
