# Team startup and handoff

Use the team repository: https://github.com/BYUISJC-team-308/INTEX. Open that checkout as the Codex project, not an empty folder. This guide is for all four teammates and their coding agents.

## One-time check for each teammate

1. Confirm repository access; obtain write access through the team if needed. Update a clean checkout to the merged main instructions without overwriting local work. Start a new task/session in the repository so instruction discovery runs against current files. Existing chats should explicitly reread updated AGENTS.md and linked startup docs.
2. Confirm your own authorized access to Drive, the current Trello board, portal, and FigJam. Verify relevant connectors/tools in the environment where work actually runs. Another person's working connection is not evidence of yours; cloud and desktop capabilities may differ.
3. Use [SOURCE_INDEX](SOURCE_INDEX.md) to open Start Here and the dated decision register; open the portal requirements relevant to your assignment and your live Trello cards. Report access gaps and obtain authorized exports where necessary. Never copy credentials or restricted course files into the repo.
4. Run the startup prompt below. Missing critical requirements block dependent decisions, but other verified work can proceed.
5. For implementation, follow README setup and verify `npm run docs:check`, `npm test`, and `npm run build`. Database/product tests need the appropriate safe environment; a build does not verify production.

## Startup verification prompt

```text
Read AGENTS.md and docs/TEAM_START.md in this repository. My name is [name].
Before changing code, report:
- The current branch/commit and instruction files you actually loaded.
- Which source-index links you opened and which you could not access.
- My live Trello cards, their list/member assignments and acceptance criteria.
- Conflicting owner descriptions, teammate prerequisites, and what can start now.
- Existing main/branch/PR work touching the intended files.
- The smallest next implementation slice and its verification plan.
Do not claim access, completion or deployment you have not verified.
```

The check passes when the agent can identify loaded files, correctly route sources, and distinguish verified access from gaps. A list of links alone does not establish that their content was read. Repository instructions guide behavior; review and CI verify only the checks they actually perform.

## Work boundaries

| Person | General area | Specific assignment rule |
| --- | --- | --- |
| Lot Holmstead | Shared backend, database/infrastructure integration | Read live Lot cards and dated workflow/dependency references |
| Bryce Harman | Admin, CRM, field review | Consume shared auth/API contracts; check live card ownership |
| Jacob Irish | Mobile field/offline/sync | Coordinate schema, IDs/retries, photos and consent |
| Matthew Grigaratos / sharkgumbo | Public site | Consume approved-only public data and inquiry APIs |

General areas do not override card members. November 30's live members put R6/R7 with Bryce and R8 with Jacob despite stale descriptions naming Lot. Agree interfaces before code, and hand off small usable endpoints/schema slices rather than waiting for complete feature screens. Lot's dependency map describes inferred integration gates as well as explicit card prerequisites.

## End-of-session handoff

Record this in the PR and update STATUS.md for material completion/blockers:

```text
Card / owner:
Branch / PR / commit:
Changed behavior or artifact:
Checks actually run and evidence:
Dependency delivered (contract/version) or still needed (owner/card):
Source/access/scope uncertainty:
Next exact action:
```

Preserve current assignments and another person's changes. Use feature PRs and the [PR workflow](PR_WORKFLOW.md): enable GitHub auto-merge only for routine changes after inspecting the diff, then verify the required CI check and deployment. Capture course evidence at required times and retain AI-use notes. Obtain explicit approval for protected workflow/toolchain and IAM/billable changes. A PR is not a production deployment or Product Owner acceptance.
