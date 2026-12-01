# Pull request and release workflow

Lot chose a simpler flow on December 1, 2026: one required CI check, then GitHub's built-in auto-merge for routine PRs. Codex review is optional and requested only when useful. Feature-branch PRs still provide the merged PR URL needed for course evidence.

## Routine application and documentation PRs

1. Branch from current `main`, keep the change focused, and run `npm run docs:check`, `npm test`, and `npm run build`. Update `DECISIONS.md` and `STATUS.md` for architecture or deployment changes; run `npm run docs:sync` for structural changes.
2. Open a PR to `main` from this repository. Check the diff, the author, and the changed files. If it touches none of the protected paths below, enable **GitHub auto-merge (squash)** on that PR. Opening a PR alone does not enable it. Draft PRs and PRs with conflicts do not merge.
3. Branch protection requires the `check` job to pass on an up-to-date branch. The job runs documentation checks, tests, and the production build once. When those conditions pass, GitHub merges the PR and the `main` push starts `Check and deploy` for the shared AWS environment.
4. Verify the `deploy` job and the visitor-facing HTTPS behavior before calling the change live. Save the merged PR, main commit, Actions run, and observed result in the handoff.

An open PR can be queued for auto-merge only after its current diff and scope are checked. Do not enable auto-merge on old, unrelated, draft, conflicted, or protected-path PRs just to clear a queue. If `main` changes, update the branch and rerun `check`; resolve conflicts normally.

## Protected changes

Changes or renames affecting `.github/`, `scripts/`, `package.json`, `package-lock.json`, `npm-shrinkwrap.json`, `.npmrc`, or `client/vite.config.js` require **separate Lot approval of the actual PR** and a **manual reviewed merge**. Do not enable auto-merge for these PRs. The same applies to AWS permission changes and billable infrastructure setup. A prior approval for a different PR does not transfer.

GitHub's native auto-merge is an opt-in per PR, not a path-aware policy engine. The PR author and merger must enforce this protected-path rule when inspecting the diff. `check` still runs for these PRs; it does not replace Lot's approval. If the branch rule blocks a separately approved protected PR, stop and resolve the rule deliberately with Lot; do not leave admin enforcement disabled.

## Reviews and course evidence

Ask a teammate to review work when it helps with shared interfaces, authentication, data safety, deployment, or the course's human-review evidence. Request `@codex review` selectively for complex changes or a second opinion; its result is not a required GitHub status and does not count as teammate review. If Codex's repository-wide automatic review setting is on, turn it off in [Codex code-review settings](https://chatgpt.com/codex/cloud/settings/code-review) to avoid spending review usage on every PR.

The dated Lot workflow and dependency lists remain planning references. Their review assignments should be checked against live Trello and course evidence requirements. This operational merge policy does not waive any instructor requirement for a teammate review.
