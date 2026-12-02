# Team operator runbook (M27 draft)

Checked against repository `main` (`2f8cd9f`) on December 2, 2026. Recheck the live deployment and update this guide as features land. Bryce should review the admin procedures; an unfamiliar teammate must follow the setup and recovery steps before M27 can be accepted.

## Start the project

1. Obtain access to [the team repository](https://github.com/BYUISJC-team-308/INTEX), then clone it and use Node.js 22. Open that checkout as the Codex project. Read [team startup](TEAM_START.md), [source index](SOURCE_INDEX.md), and your live Trello card.
2. From the repository root, run `npm ci`, then `npm run dev`. Open `http://localhost:5173/` for the public site, `/admin` for the staff shell, and `/field` for the phone-first shell. The local Express API runs on port 3000.
3. For database work, create your own local `.env` from `.env.example` and set `DATABASE_URL` to an authorized local or development PostgreSQL instance. Run the API with `node --env-file=.env --watch server/index.js` in one terminal and `npm run dev:client` in another. The standard `npm run dev` command does not load `.env`. Never commit `.env` or paste credentials into a PR. The app starts without a database, but `/api/db-health` will return 503 until PostgreSQL is reachable.
4. Before a PR, run `npm run docs:check`, `npm test`, and `npm run build`. For structural changes, follow [AGENTS.md](../AGENTS.md) and update the project map, decision and status notes.

## What currently works

| Check | Expected current result | Meaning |
| --- | --- | --- |
| `/api/health` | HTTP 200, `{"status":"ok"}` | Node/Express is responding; this does not test PostgreSQL. |
| `/api/db-health` | HTTP 200 with database access; otherwise HTTP 503 | Runs `SELECT 1`; it does not test application tables or writes. |
| `/api/public/overview` | HTTP 200, `awaiting_approved_reports` with empty metrics | No real approved-results query exists yet. |
| `/api/admin/*`, `/api/field/*` | HTTP 503 and `Cache-Control: no-store` | These data APIs intentionally remain closed until real staff identity, MFA and roles are integrated. |
| `/`, `/admin`, `/field` | React pages load | `/admin` has a browser-only sample editor and version history; it is not authenticated staff publishing. `/field` remains a shell, not an offline workflow. |

The source of truth for these responses is `server/index.js` and `server/routes/`. Avoid entering real beneficiary, staff or donor data into unfinished screens. No product tables, admin sign-in, MFA, offline sync, database-backed approval or durable audit workflow has been verified in this foundation.

## Release and verify

1. Work in a feature branch. Push a PR. For routine changes, inspect the diff and enable GitHub auto-merge (squash); the required `check` job must pass on an up-to-date branch. Protected workflow and toolchain changes require Lot's separate approval and a manual reviewed merge. See [the PR workflow](PR_WORKFLOW.md). A green PR check alone does not deploy.
2. A merge to `main` starts [GitHub Actions deployment](https://github.com/BYUISJC-team-308/INTEX/actions/workflows/deploy.yml) to `intex-r12-production` Elastic Beanstalk in AWS `us-west-2`. The workflow builds, uploads a version, updates the environment, checks its version against the merge commit, then probes `/api/health` and `/api/db-health` over HTTPS. Teammates deploy through GitHub; individual AWS keys are not required.
3. After the deploy job is green, open the [public HTTPS site](https://intex.3-08.is404.net/) and its `/admin`, `/field`, `/api/health`, `/api/db-health`, and `/api/public/overview` paths. Confirm expected behavior for the feature changed, including denied access where applicable. Record the Actions run, commit, observed URLs and test results in the handoff. Do not infer database or feature success from `/api/health` alone.
4. If `check` or `deploy` fails, open that job's log first. For deployment problems, inspect Elastic Beanstalk `intex-r12-production` health, events and deployed version in `us-west-2`. Compare the version to the merge commit. If it is old, report a failed release. Re-run a failed job only after identifying the cause. The workflow supports retrying the same commit without recreating its application version.

See [deployment details](DEPLOY.md) and [the R12 migration record](R12_DEPLOYMENT.md). On December 2, `intex.3-08.is404.net` was cut over to `intex-r12-production.us-west-2.elasticbeanstalk.com` (two-AZ ALB in `10.20.0.0/16` with `us-west-2` ACM HTTPS and port-80 `301` redirect). GitHub Actions deploys directly to `intex-r12-production`.

## Common failures

| Symptom | First checks | Action |
| --- | --- | --- |
| `npm ci` fails | Node version and lockfile; use Node 22 | Restore the supported version and rerun. Do not delete the lockfile to hide a dependency mismatch. |
| Local page does not load | `npm run dev` output and port 5173 | Correct the startup error; check whether another process owns the port. |
| `/api/health` fails | Server output or deploy job, Beanstalk events | Resolve the app startup/deploy issue before diagnosing product data. |
| `/api/db-health` is 503 | Confirm the local API was started with `--env-file=.env` and `DATABASE_URL` is set; then check production RDS status, EB settings/secret access, network rules | Confirm an authorized database connection. Do not print secret values. |
| Staff/field API returns 503 | Current route guards | Expected until M11/M25 and downstream integration are implemented. Do not bypass the guard for a demo. |
| Public impact is empty | `/api/public/overview` and approval pipeline | Expected until the schema and approved-only query exist. Never seed invented impact figures. |
| New commit is not visible | Actions deploy job, EB deployed version, then CloudFront cache/response | Repair the deploy; verify the origin version, then refresh the HTTPS site and compare commit evidence. |
| HTTPS site fails or certificate warning appears | Class DNS CNAME, CloudFront distribution status and alias, `us-east-1` ACM certificate | Check public DNS and certificate status; do not redirect users to the HTTP origin as a workaround. |

## Administration and data safety

The current `/admin` page is an **admin preview with fictional data**. Open **Website Content** to inspect the public-page preview and version history. The **Preview role** selector has Staff editor and Admin options; choose Admin to try browser-only edits and restores. Saves remain in this browser's local storage, and the public site does not read them. A restore creates a new preview version, while consent withdrawal removes affected content from retained versions. Use fictional text and media only. Clearing browser storage removes the preview history; it is not a production backup.

There is still no real admin account setup, staff role assignment, database-backed CRM, approval/publishing, export, or durable audit workflow. Bryce owns admin integration and should add procedures when those behaviors are verified; Jacob should add field draft/sync recovery steps when implemented. Preserve the route guard and approved-only public data boundary in [the foundation guide](FOUNDATION.md).

The private Multi-AZ PostgreSQL RDS instance `intex-postgres-r12` has **7-day automated backup retention** (preferred window `13:29–13:59` UTC), and `intex-r12-production` connects as the least-privilege `intex_app` role via Secrets Manager (`intex/r12/app-db-secret-mzpqZb`). Automated snapshots (`rds:intex-postgres-r12-2026-12-02-06-49`, `rds:intex-postgres-r12-2026-12-02-13-41`) are `available`, but a live restore of representative records has **not** yet been demonstrated (S15). To run the S15 restore test after `R8` schema/data are loaded:

1. Obtain explicit approval for the temporary billable RDS instance.
2. Restore the latest automated snapshot into an isolated private RDS instance in `intex-r12-vpc` (`aws rds restore-db-instance-from-db-snapshot --db-instance-identifier intex-postgres-r12-restore-test --db-snapshot-identifier <snapshot-id> --db-subnet-group-name <r12-subnet-group> --no-publicly-accessible`).
3. Connect from inside `intex-r12-vpc` (read-only) and compare table row counts and sample records against `intex-postgres-r12`.
4. Delete the temporary recovery instance (`--skip-final-snapshot`) after capturing S15 evidence.

Production account or permission changes and billable infrastructure require explicit approval under [team instructions](../AGENTS.md). Current services and ownership questions are tracked in the [M24 cost inventory](COSTS_AND_OWNERSHIP.md). SRCA has not set a monthly budget or acquired its own domain.

## Handoff check for M27

- Bryce reviews the admin wording against implemented staff actions.
- An unfamiliar teammate follows setup, build, release verification and troubleshooting instructions, then records where they succeeded or got stuck.
- Add procedures for real admin/field features only after the relevant PR and integration test. Record reviewer, test evidence, limitations and next action in [STATUS.md](../STATUS.md) and the M27 card.
