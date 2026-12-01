import test from 'node:test';
import assert from 'node:assert/strict';
import run from './ai-auto-merge.js';
import { CODEX_APP_ID, CODEX_BOT_ID } from './ai-merge-policy.js';

function fixture({ findings = false, permission = 'write', ci = 'success', head = 'head', files = [], changedFiles = files.length } = {}) {
  const calls = [];
  const pr = { number: 8, changed_files: changedFiles, state: 'open', draft: false, user: { login: 'writer' },
    head: { sha: head, repo: { full_name: 'team/repo' } },
    base: { sha: 'base', repo: { full_name: 'team/repo' } }, mergeable: true, html_url: 'url' };
  const summary = { id: 1, user: { id: CODEX_BOT_ID, type: 'Bot' },
    performed_via_github_app: { id: CODEX_APP_ID },
    body: '<!-- codex-pull-request-review-summary -->\n<!-- codex-review-state:v1 '
      + JSON.stringify({ code_review: { commit_sha: 'head', status: 'completed',
        has_any_findings: findings, has_unresolved_findings: findings } }) + ' -->' };
  const rest = {
    pulls: { list: 'prs', listFiles: 'files', get: async () => ({ data: pr }),
      merge: async (args) => { calls.push(['merge', args]); return { data: { merged: true, sha: 'merged' } }; } },
    repos: { getCollaboratorPermissionLevel: async () => ({ data: { permission } }),
      listCommitStatusesForRef: 'statuses',
      createCommitStatus: async (args) => { calls.push(['status', args.state]); } },
    issues: { listComments: 'comments', createComment: async (args) => { calls.push(['comment', args]); } },
    actions: { listWorkflowRuns: 'runs', listWorkflowRunArtifacts: 'proofs', createWorkflowDispatch: async (args) => { calls.push(['dispatch', args]); } },
    git: { getRef: async () => ({ data: { object: { sha: 'base' } } }) },
  };
  return { calls, args: { context: { repo: { owner: 'team', repo: 'repo' } }, core: { info() {} },
    github: { rest, paginate: async (method) => ({ prs: [pr], files, comments: [summary], runs: [{
      id: 123, event: 'pull_request_target', head_sha: head, status: 'completed', conclusion: ci,
      pull_requests: [{ number: 8, head: { sha: head } }],
    }], proofs: [{ name: `trusted-ci-8-${head}-base`, expired: false }], statuses: [{ id: 1, context: 'Trusted PR CI', creator: { login: 'github-actions[bot]' },
      state: 'success', description: 'base:base', target_url: 'https://github.com/team/repo/actions/runs/123' }]
    })[method] } } };
}
test('clean current AI and CI merge exact head and dispatch deployment', async () => {
  const { calls, args } = fixture();
  await run(args);
  assert.deepEqual(calls.map(([name]) => name), ['status', 'merge', 'dispatch']);
  assert.equal(calls[1][1].sha, 'head');
  assert.equal(calls[2][1].workflow_id, 'deploy.yml');
  assert.equal(calls[2][1].ref, 'main');
});
test('findings, failed CI, stale review and non-writers cannot merge or deploy', async () => {
  for (const options of [{ findings: true }, { ci: 'failure' }, { head: 'new-head' }, { permission: 'read' }]) {
    const { calls, args } = fixture(options);
    await run(args);
    assert.equal(calls.some(([name]) => ['merge', 'dispatch'].includes(name)), false);
  }
});

test('deployment and gate changes, including renames, require separate approval', async () => {
  for (const file of [
    { filename: '.github/workflows/deploy.yml' },
    { filename: 'scripts/ai-auto-merge.js' },
    { filename: 'package-lock.json' },
    { filename: 'npm-shrinkwrap.json' },
    { filename: '.npmrc' },
    { filename: 'client/vite.config.js' },
    { filename: 'elsewhere.txt', previous_filename: '.github/workflows/deploy.yml' },
  ]) {
    const { calls, args } = fixture({ files: [file] });
    await run(args);
    assert.deepEqual(calls, [['status', 'failure']]);
  }
});

test('an incomplete or missing changed-file count blocks merge', async () => {
  for (const changedFiles of [3001, null, 1]) {
    const { calls, args } = fixture({ files: [], changedFiles });
    await run(args);
    assert.deepEqual(calls, [['status', 'failure']]);
  }
});
