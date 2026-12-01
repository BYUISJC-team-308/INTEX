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
  const run = { id: 123, event: 'pull_request_target', head_sha: sha,
    status: 'completed', conclusion: 'success', pull_requests: [{ number: 6, head: { sha } }] };
  const status = { id: 1, context: 'Trusted PR CI', creator: { login: 'github-actions[bot]' },
    state: 'success', description: 'base:base', target_url: 'https://github.com/team/repo/actions/runs/123' };
  const artifacts = [{ name: `trusted-ci-6-${sha}-base`, expired: false }];
  assert.equal(ciGate([run], sha, 'base', 6, [status], artifacts), true);
  assert.equal(ciGate([run], sha, 'base', 6, [status], [{ name: `trusted-ci-6-${sha}-old-base`, expired: false }]), false);
  assert.equal(ciGate([run], sha, 'base', 6, [status], [{ name: 'trusted-ci-6-older-head', expired: false }]), false);
  assert.equal(ciGate([run], sha, 'new-base', 6, [status], artifacts), false);
  assert.equal(ciGate([run], 'new-head', 'base', 6, [status], artifacts), false);
  assert.equal(ciGate([run], sha, 'base', 7, [status], artifacts), false);
  assert.equal(ciGate([{ ...run, event: 'pull_request' }], sha, 'base', 6, [status], artifacts), false);
  assert.equal(ciGate([run], sha, 'base', 6, [status, { ...status, id: 2, state: 'failure' }], artifacts), false);
  assert.equal(ciGate([run], sha, 'base', 6, [{ ...status, creator: { login: 'writer' } }], artifacts), false);
  assert.equal(ciGate([{ ...run, conclusion: 'failure' }], sha, 'base', 6, [status], artifacts), false);
});
test('a late old-head summary does not hide the current-head review', () => {
  const lateOld = { ...summary({ commit_sha: 'older-head', has_any_findings: true }), id: 3 };
  assert.equal(reviewGate([summary(), lateOld], sha).state, 'success');
  const currentRunning = { ...summary({ status: 'running' }), id: 2 };
  assert.notEqual(reviewGate([summary(), currentRunning, lateOld], sha).state, 'success');
});
