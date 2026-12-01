import test from 'node:test';
import assert from 'node:assert/strict';
import { reviewGate, ciGate, CODEX_APP_ID, CODEX_BOT_ID } from './ai-merge-policy.js';

const sha = 'a'.repeat(40);
const summary = (overrides = {}) => ({ id: 1, user: { id: CODEX_BOT_ID, type: 'Bot' },
  performed_via_github_app: { id: CODEX_APP_ID },
  body: '<!-- codex-pull-request-review-summary -->\n<!-- codex-review-state:v1 '
    + JSON.stringify({ code_review: { commit_sha: sha, status: 'completed',
      has_any_findings: false, has_unresolved_findings: false, ...overrides } }) + ' -->' });

test('only a completed clean review of the current commit passes', () => {
  assert.equal(reviewGate([summary()], sha).state, 'success');
  for (const result of [[], [summary({ commit_sha: 'old' })], [summary({ status: 'running' })],
    [summary({ status: 'failed' })], [summary({ has_any_findings: true })],
    [summary({ has_unresolved_findings: true })], [summary({ has_any_findings: null })]]) {
    assert.notEqual(reviewGate(result, sha).state, 'success');
  }
});
test('forged identities, malformed summaries and stale clean results cannot pass', () => {
  assert.notEqual(reviewGate([{ ...summary(), user: { id: 1, type: 'User' } }], sha).state, 'success');
  assert.notEqual(reviewGate([{ ...summary(), performed_via_github_app: null }], sha).state, 'success');
  assert.notEqual(reviewGate([{ ...summary(), body: '<!-- codex-pull-request-review-summary --> nice work' }], sha).state, 'success');
  assert.notEqual(reviewGate([summary(), { ...summary({ status: 'running' }), id: 2 }], sha).state, 'success');
});
test('CI must pass for this PR, head and current base; newest rerun wins', () => {
  const run = { event: 'pull_request', head_sha: sha, run_number: 1, run_attempt: 1,
    status: 'completed', conclusion: 'success', pull_requests: [{ number: 6, base: { sha: 'base' } }] };
  assert.equal(ciGate([run], sha, 'base', 6), true);
  assert.equal(ciGate([run], sha, 'new-base', 6), false);
  assert.equal(ciGate([run], 'new-head', 'base', 6), false);
  assert.equal(ciGate([run], sha, 'base', 7), false);
  assert.equal(ciGate([{ ...run, event: 'workflow_dispatch' }], sha, 'base', 6), false);
  assert.equal(ciGate([run, { ...run, run_attempt: 2, conclusion: 'failure' }], sha, 'base', 6), false);
});
test('a late old-head summary does not hide the current-head review', () => {
  const lateOld = { ...summary({ commit_sha: 'older-head', has_any_findings: true }), id: 3 };
  assert.equal(reviewGate([summary(), lateOld], sha).state, 'success');
  const currentRunning = { ...summary({ status: 'running' }), id: 2 };
  assert.notEqual(reviewGate([summary(), currentRunning, lateOld], sha).state, 'success');
});
