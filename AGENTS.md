# INTEX team instructions

## Start work

- Read the requirements, decisions, and code relevant to the task. Use `docs/SOURCE_INDEX.md` to find the authoritative source. Check the live Intex 3-08 Trello card when ownership or acceptance criteria matter; dated snapshots can be stale.
- Check the current branch, worktree, `main`, and related PRs before editing. Preserve teammates' work and coordinate changes to shared interfaces.
- If a source is unavailable, state the gap and continue work that does not depend on it. Do not present an assumption as a verified requirement or claim deployment without checking it.

## Build and ship

- Use the PERN stack and the existing `client/`, `server/`, and `db/` layout. Protect staff routes with server-side authentication and roles. Public data must be approved and consent-appropriate; never expose private beneficiary details or withdrawn records.
- Team members with repository write access may push feature branches, open PRs, and enable squash auto-merge or merge their own ready PRs. **No separate Lot approval, mandatory Codex review, or manual merge is required for any file type**, including workflows, scripts, dependencies, and deployment code. Follow [the PR workflow](docs/PR_WORKFLOW.md): inspect the diff, resolve conflicts, and let the required `check` job pass. Do not bypass branch protection to merge a failing PR.
- AWS account access is separate from repository access. Teammates may make authorized cloud changes; document expected cost and security impact for new resources or IAM changes, and keep credentials in approved secret storage. Never commit credentials, `.env`, beneficiary data, or restricted course materials.
- Run `npm run docs:check`, `npm test`, and `npm run build` before a PR. For structural changes, run `npm run docs:sync` and commit the generated map. Update `DECISIONS.md` and `STATUS.md` when architecture or deployment changes, as required by CI. Keep the relevant README or foundation guidance current when contracts or setup change.
- Verify the deploy job and changed HTTPS behavior before calling a merge live. Record the PR, commit, checks, and any remaining handoff in the card or PR. Preserve course evidence and AI-use disclosure where the assignment requires it.

## Review focus

Reviews are optional unless the course explicitly requires a human review. When reviewing, check the actual diff and relevant tests. Pay particular attention to authentication, roles, public approval and consent, offline report duplication, SQL, credentials, and deployment behavior. Do not treat an AI review as proof of correctness or as a human teammate's review.
