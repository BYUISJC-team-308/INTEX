# Pull request and release workflow

Everyone with repository write access can push a feature branch, open a PR, and merge their own ready work. GitHub requires the up-to-date `check` job, but does not require an approving review. A merged PR also supplies the URL needed for course evidence.

1. Branch from current `main`. Make the change and run `npm run docs:check`, `npm test`, and `npm run build`. Update decision/status notes for architecture or deployment changes and run `npm run docs:sync` for structural changes.
2. Open a PR to `main` and inspect its diff. Resolve conflicts and ensure the intended files and generated changes are included. Enable squash auto-merge if you want GitHub to merge when `check` passes, or merge it yourself after the check passes. This applies to workflows, scripts, dependencies, and deployment changes too; no separate Lot approval or manual merge is required.
3. A merge to `main` starts the shared AWS deploy workflow. Verify the deploy job and the changed behavior at the HTTPS site before reporting the release as live. Record the PR, merge commit, Actions run, and result in the handoff.

Draft or conflicted PRs cannot merge. Do not bypass a failed required check or enable auto-merge on an unrelated PR just to clear the queue. If `main` moves, update the branch and rerun the check. Repository access does not grant AWS account access; use authorized credentials and document cost/security impact for cloud resource or IAM changes.

Teammate and Codex reviews are optional for normal work and useful for shared interfaces or high-risk changes. Follow any separate instructor requirement for human review or evidence; a Codex review does not count as a human review.
