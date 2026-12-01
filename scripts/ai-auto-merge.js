import { reviewGate, ciGate, trustedRunId } from './ai-merge-policy.js';

// Runs only from trusted default-branch code. Never check out or execute PR code
// in this privileged workflow; the separate, read-only PR CI does that work.
export default async function run({ github, context, core }) {
  const repo = context.repo;
  const prs = await github.paginate(github.rest.pulls.list, { ...repo, state: 'open', base: 'main', per_page: 100 });
  for (const item of prs) {
    const { data: pr } = await github.rest.pulls.get({ ...repo, pull_number: item.number });
    if (pr.draft || pr.head.repo?.full_name !== pr.base.repo.full_name) continue;
    const { data: access } = await github.rest.repos.getCollaboratorPermissionLevel({ ...repo, username: pr.user.login });
    if (!['admin', 'maintain', 'write'].includes(access.permission)) continue;

    const comments = await github.paginate(github.rest.issues.listComments, { ...repo, issue_number: pr.number, per_page: 100 });
    const files = await github.paginate(github.rest.pulls.listFiles, { ...repo, pull_number: pr.number, per_page: 100 });
    const protectedPath = (path) => path && (path.startsWith('.github/') || path.startsWith('scripts/')
      || ['package.json', 'package-lock.json', 'npm-shrinkwrap.json', '.npmrc', 'client/vite.config.js'].includes(path));
    const changesTrust = !Number.isInteger(pr.changed_files) || pr.changed_files !== files.length || files.some((file) => protectedPath(file.filename) || protectedPath(file.previous_filename));
    const gate = changesTrust
      ? { state: 'failure', reason: 'Trust/deployment changes require Lot approval' }
      : reviewGate(comments, pr.head.sha);
    await github.rest.repos.createCommitStatus({ ...repo, sha: pr.head.sha,
      context: 'Codex AI review', state: gate.state, description: gate.reason,
      target_url: pr.html_url });
    if (gate.state !== 'success') {
      const marker = `<!-- intex-codex-request:${pr.head.sha} -->`;
      const requested = comments.some((c) => c.user?.login === 'github-actions[bot]' && c.body?.includes(marker));
      // Request once per head. A review with findings needs changes, not repeated retries.
      if (gate.state === 'pending' && !requested && gate.reason !== 'Codex has not completed successfully') {
        await github.rest.issues.createComment({ ...repo, issue_number: pr.number,
          body: `${marker}\n@codex review` });
      }
      core.info(`#${pr.number}: ${gate.reason}`);
      continue;
    }

    // Consult the known CI workflow, not an arbitrary check with a matching name.
    const runs = await github.paginate(github.rest.actions.listWorkflowRuns, {
      ...repo, workflow_id: 'trusted-pr-check.yml', event: 'pull_request_target', per_page: 100 });
    const statuses = await github.paginate(github.rest.repos.listCommitStatusesForRef, {
      ...repo, ref: pr.head.sha, per_page: 100 });
    const proofRun = trustedRunId(statuses);
    const artifacts = runs.some((r) => r.id === proofRun)
      ? await github.paginate(github.rest.actions.listWorkflowRunArtifacts, { ...repo, run_id: proofRun, per_page: 100 })
      : [];
    const { data: main } = await github.rest.git.getRef({ ...repo, ref: 'heads/main' });
    if (!ciGate(runs, pr.head.sha, main.object.sha, pr.number, statuses, artifacts)) {
      core.info(`#${pr.number}: waiting for successful CI against current main`);
      continue;
    }

    // Refresh after API reads. GitHub's merge endpoint also compares the exact
    // expected head SHA and respects configured branch requirements.
    const { data: current } = await github.rest.pulls.get({ ...repo, pull_number: pr.number });
    if (current.head.sha !== pr.head.sha || current.draft || current.state !== 'open'
      || current.base.sha !== main.object.sha || current.mergeable !== true) continue;
    const { data: merged } = await github.rest.pulls.merge({ ...repo, pull_number: pr.number,
      sha: pr.head.sha, merge_method: 'squash' });
    if (!merged.merged) throw new Error(`PR #${pr.number} was not merged: ${merged.message}`);
    core.info(`Merged #${pr.number}: ${merged.sha}`);
    // GITHUB_TOKEN merges do not trigger push workflows. An explicit dispatch
    // runs the existing check/deploy workflow rather than silently skipping AWS.
    await github.rest.actions.createWorkflowDispatch({ ...repo, workflow_id: 'deploy.yml', ref: 'main' });
    // Re-evaluate other PRs after their CI has tested the newly changed base.
    break;
  }
}
