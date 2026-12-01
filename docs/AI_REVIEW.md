# AI review and automatic merging

Lot requested this policy on November 30, 2026: routine team PRs use AI review and automated checks instead of waiting for teammate approval.

## Merge conditions

The **AI review and merge** workflow evaluates open, non-draft PRs into main from this same repository whose author currently has write/maintain/admin permission. Fork/external-author PRs are not automatically merged.

1. Request `@codex review` once per head when no current result exists.
2. Require the authenticated Codex app's structured v1 review summary for the **exact head SHA**, status completed, and both findings flags explicitly false. Missing, running, malformed, errored, stale or finding-bearing results never pass. Fix findings with a new commit and obtain a fresh review.
3. Require **Trusted PR checks** (`trusted-pr-check.yml`), defined by main through pull_request_target, to pass for the exact PR head and current base. It runs fixed documentation checks/policy, node tests and the Vite build; a separate job that never executes PR code publishes the commit-specific Trusted PR CI status. The merge gate verifies that status, its trusted workflow run, and an immutable artifact named by the isolated reporter for the exact head. This prevents a later PR-head association from reusing an old run. PR edits to deploy.yml cannot weaken this gate. If main moved, update/rebase the PR branch and rerun CI/review. Merge conflicts require resolution.
4. Refresh PR metadata, then squash merge with the expected head SHA. GitHub branch requirements still apply; no admin bypass is requested by the workflow.
5. Explicitly dispatch the existing check/deploy workflow on main. GitHub suppresses push-triggered workflows for GITHUB_TOKEN merges, so this dispatch prevents a silent deployment skip. Dispatch deployment is restricted to main and rechecks/builds before AWS access.

This uses the existing Codex GitHub connection; it does not require a new API key. AI reviews can miss defects. No review, rate-limit failure or unknown summary format is treated as success. The summary format is an observed integration contract; a future format change blocks merging until the parser is updated and tested.

## Repository settings

Protect main with PRs, **zero required human approvals**, required `check`, `Trusted PR CI` and `Codex AI review` statuses (GitHub Actions), up-to-date branches, and no force pushes/deletions. Enable GitHub auto-merge as a convenience, but do not enable it on an unprotected PR before both required gates are configured. The workflow itself performs the guarded merge and does not depend on a queued auto-merge request.

The privileged workflow checks out only main and runs main's gate script; it never checks out or executes PR code. It uses a short-lived GitHub token for status, review-request comment, merge and deploy-dispatch APIs. Dependency installation disables lifecycle scripts. Tests and the build execute in separate fresh containers with a read-only checkout, no network, no credentials, no extra capabilities and only temporary writable output directories. The gated build uses main's separately installed Vite toolchain/configuration and an explicit `/workspace/client` root, so PR edits cannot redirect it to a dummy frontend. Client symlinks are rejected, test-created temporary files do not survive into the build container, and the trusted wrapper disables discovery of PR-controlled PostCSS configuration. PR code cannot replace source files or hide index edits before the build. Trusted documentation checks run outside that container. A separate job that never executes PR code has only status-write permission. Main's required gates also protect manual merging.

Configure native Codex reviews for all team PRs/every push where repository settings allow. The workflow also requests missing reviews; agents can comment `@codex review` if the bot does not respond. Native settings alone are not the merge gate.

## Operations and evidence

- Check the `Codex AI review` status and **AI review and merge** logs for the blocking reason. Fix/rebase the PR and push; do not manually mark the result successful.
- After merge, verify **Check and deploy**'s dispatch run and the live deployed commit/health. If dispatch fails, rerun the deploy workflow on main; a merge alone does not prove deployment.
- The workflow also supports manual dispatch to reevaluate existing PRs after installation or an interrupted run.
- Stop automatic merging by disabling **AI review and merge** in Actions; retain branch checks. Do not remove the checks just to make a stuck PR pass.
- Current course card R15 describes teammate review. Automation replaces the team's operational approval wait per Lot's direction; it does not prove that an instructor's human-review evidence requirement is satisfied. Retain that distinction in the submission pack.
- Dated Lot workflow/dependency snapshots retain their original reviewer routing as history. This policy supersedes their routine teammate-approval waits, not their technical integration prerequisites.

References: [Codex GitHub review](https://learn.chatgpt.com/docs/third-party/github), [GitHub token event behavior](https://docs.github.com/en/actions/concepts/security/github_token).

Trust boundary: automatic merging rejects changes or renames affecting `.github/`, `scripts/`, `package.json`, `package-lock.json`, `npm-shrinkwrap.json`, `.npmrc`, or `client/vite.config.js`. These can change the privileged gate, deployment, or trusted build toolchain and require separate Lot approval and a manual reviewed merge. Routine application and documentation PRs continue automatically.

Review initiation: after opening a PR or pushing a new head, the working Codex account must check for a current-head native review and post `@codex review` through its user-authenticated GitHub connection if none is running or completed. During activation, the Actions bot's mention did not initiate a native review. Automatic merging still requires an authentic clean result; this initiation step requires no teammate approval.
