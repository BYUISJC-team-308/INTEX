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

export function ciGate(runs, sha, baseSha, number) {
  const candidates = runs.filter((run) => run.event === 'pull_request'
    && run.head_sha === sha && run.pull_requests?.some((pr) => pr.number === number));
  candidates.sort((a, b) => b.run_number - a.run_number || b.run_attempt - a.run_attempt);
  const latest = candidates[0];
  if (!latest || latest.status !== 'completed' || latest.conclusion !== 'success') return false;
  // Check the tested base too: a green run from before another PR merged is stale.
  return latest.pull_requests.some((pr) => pr.number === number && pr.base?.sha === baseSha);
}
