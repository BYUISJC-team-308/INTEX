// Parse only the authenticated Codex app's structured, commit-specific result.
// Unknown formats/states fail closed; prose or a thumbs-up is not an approval.
export const CODEX_APP_ID = 1144995;
export const CODEX_BOT_ID = 199175422;

export function reviewGate(comments, sha) {
  const summaries = comments.filter((comment) =>
    comment.user?.id === CODEX_BOT_ID && comment.user?.type === 'Bot'
    && comment.performed_via_github_app?.id === CODEX_APP_ID
    && comment.body?.startsWith('<!-- codex-pull-request-review-summary -->'));
  summaries.sort((a, b) => b.id - a.id);
  if (!summaries.length) return { state: 'pending', reason: 'Awaiting Codex review' };
  let result;
  for (const summary of summaries) {
    const match = summary.body.match(/<!-- codex-review-state:v1 (\{[^\n]+\}) -->/);
    if (!match) return { state: 'failure', reason: 'Unrecognized Codex result format' };
    let parsed;
    try { parsed = JSON.parse(match[1]).code_review; }
    catch { return { state: 'failure', reason: 'Invalid Codex review result' }; }
    // Older-head reviews can finish later and get a newer comment ID. Select
    // the newest result within this head, not the newest summary globally.
    if (parsed?.commit_sha === sha) { result = parsed; break; }
  }
  if (!result) return { state: 'pending', reason: 'Review is for a different commit' };
  if (result.status !== 'completed') return { state: 'pending', reason: 'Codex has not completed successfully' };
  if (result.has_any_findings !== false || result.has_unresolved_findings !== false) {
    return { state: 'failure', reason: 'Codex findings require fixes and a fresh review' };
  }
  return { state: 'success', reason: 'Codex completed this commit with no findings' };
}

export function ciGate(runs, sha, baseSha, number, statuses) {
  const latest = statuses.filter((s) => s.context === 'Trusted PR CI'
    && s.creator?.login === 'github-actions[bot]').sort((a, b) => b.id - a.id)[0];
  if (!latest || latest.state !== 'success' || latest.description !== `base:${baseSha}`) return false;
  const id = Number(latest.target_url?.match(/\/actions\/runs\/(\d+)$/)?.[1]);
  // These runs are fetched from trusted-pr-check.yml, whose definition comes
  // from main via pull_request_target, not the PR's editable workflow file.
  const run = runs.find((r) => r.id === id);
  return Boolean(run && run.event === 'pull_request_target' && run.head_sha === baseSha
    && run.status === 'completed' && run.conclusion === 'success'
    && run.pull_requests?.some((pr) => pr.number === number && pr.head?.sha === sha));
}
