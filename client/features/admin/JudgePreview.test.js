import assert from 'node:assert/strict';
import test from 'node:test';
import { JUDGE_DEMO_EXPIRES_AT, judgeDemoAvailable } from './judgeDemo.js';

test('temporary judge demo expires closed after the presentation window', () => {
  const expiry = Date.parse(JUDGE_DEMO_EXPIRES_AT);
  assert.equal(judgeDemoAvailable(expiry - 1), true);
  assert.equal(judgeDemoAvailable(expiry), false);
  assert.equal(judgeDemoAvailable(expiry + 1), false);
});
