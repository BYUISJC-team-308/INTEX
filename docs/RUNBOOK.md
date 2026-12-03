# Team operator runbook (M27)

Checked against repository `main` (`c4c5c50`) and live `intex-r12-production` on December 2, 2026. Bryce should review the admin procedures; an unfamiliar teammate must follow the setup and troubleshooting steps before M27 can be accepted.

## Start the project

1. Obtain access to [the team repository](https://github.com/BYUISJC-team-308/INTEX), then clone it and use Node.js 22. Open that checkout as the Codex project. Read [team startup](TEAM_START.md), [source index](SOURCE_INDEX.md), and your live Trello card.
2. From the repository root, run `npm ci`, then `npm run dev`. Open `http://localhost:5173/` for the public site, `/admin` for the staff shell, and `/field` for the phone-first shell. The local Express API runs on port 3000.
3. For database work, create your own local `.env` from `.env.example` and set `DATABASE_URL` to an authorized local or development PostgreSQL instance. Run the API with `node --env-file=.env --watch server/index.js` in one terminal and `npm run dev:client` in another. The standard `npm run dev` command does not load `.env`. Never commit `.env` or paste credentials into a PR. The app starts without a database, but `/api/db-health` will return 503 until PostgreSQL is reachable.
4. Before a PR, run `npm run docs:check`, `npm test`, and `npm run build`. For structural changes, follow [AGENTS.md](../AGENTS.md) and update the project map, decision and status notes.

## What currently works

| Check | Expected current result | Meaning |
| --- | --- | --- |
| `/api/health` | HTTP 200, `{"status":"ok"}` | Node/Express is responding; this does not test PostgreSQL. |
| `/api/db-health` | HTTP 200 with database access; otherwise HTTP 503 | Runs `SELECT 1` as least-privilege `intex_app` in production. |
| `/api/public/overview`, `/api/public/map` | HTTP 200, `published` (or `awaiting_approved_reports` if empty) | Aggregates only approved, consent-eligible field entries (`pending`/`rejected`/withdrawn excluded). |
| `/api/inquiries/status` | HTTP 200, `{"available":true}` in production | Contact form persists to PostgreSQL with `Idempotency-Key` deduplication and rate limiting. |
| `/api/admin/*`, `/api/staff/session` | HTTP 401 when signed out; HTTP 200 when signed in | Protected by Cognito Email-OTP (`us-west-2_R3bK8iICf`), opaque revocable sessions, CSRF, and `staff_user.access_role`. |
| `/api/field/*` | HTTP 503 and `Cache-Control: no-store` | Remains closed until mobile report sync is mounted and verified. |
| `/`, `/admin`, `/field` | React pages load | `/` serves public pages; `/admin` serves authenticated CRM, Field Reports, and Content tools; `/field` remains a shell. |

The source of truth for these responses is `server/index.js` and `server/routes/`. Avoid entering real beneficiary PII or unconsented photos. Known limitations: `/api/field/*` remains closed (`503`), `C10`/`S7` real outbound email is incomplete (no SRCA-owned sender domain), `intex.3-08.is404.net` is an instructor-owned class hostname, and SRCA has not set a monthly budget.

## Release and verify

1. Work in a feature branch and push a PR. Inspect the diff, then enable GitHub auto-merge (squash) or merge it yourself after the required up-to-date `check` job passes. This includes workflow and toolchain changes; see [the PR workflow](PR_WORKFLOW.md). A green PR check alone does not deploy.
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
| Staff API returns 401; `/api/field/*` returns 503 | Sign-in session (`GET /api/auth/login`) and route guards | Expected when signed out (`401`) or for unmounted `/api/field/*` (`503`). Sign in via Cognito Email-OTP for `/admin`. |
| Public impact is empty | `/api/public/overview` and approval pipeline | Expected when no approved, consent-eligible field entries exist. Approve reports in `/admin → Field Reports`; never invent impact figures. |
| New commit is not visible | Actions deploy job, `intex-r12-production` deployed version | Check GitHub Actions and Elastic Beanstalk events; verify the deployed commit matches `main`. |
| HTTPS site fails or certificate warning appears | Class DNS CNAME, R12 ALB (`awseb--AWSEB-5h5twbV9ihza`), `us-west-2` ACM certificate | Check `intex.3-08.is404.net` CNAME -> `intex-r12-production.us-west-2.elasticbeanstalk.com` and ALB target health. |

## Administration and data safety

1. **Staff sign-in & roles (`M11`):** Invited staff sign in at `/admin` via **Amazon Cognito Managed Login** (`us-west-2_R3bK8iICf`, Email-OTP MFA required). The server maps `auth_subject` to `staff_user.access_role` (`admin`, `editor`, or `viewer`), issues an 8-hour `HttpOnly`/`Secure`/`SameSite=Strict` `__Host-intex_staff` session cookie, and requires `X-CSRF-Token` + exact HTTPS `Origin` on writes.
2. **Field Reports & Public Site (`M22`, `M6`, `S12`):** Editors/admins submit reports in `/admin → Field Reports`; admins approve or reject them with consent verification. Only approved, consent-eligible reports appear on `/` (`GET /api/public/overview`, `/api/public/map`, `/api/public/pillars`).
3. **CRM & Audit (`M13`, `M14`, `M25`):** Contact inquiries persist to PostgreSQL with normalized-email contact matching, `Idempotency-Key` deduplication, and rate limiting (`S6`). Staff CRM edits, notes, assignments, responses, and admin CSV exports write sanitized actor-bearing records to `staff_audit_event` (`022`).
4. **Backups & Restore (`S15`):** `intex-postgres-r12` has **7-day automated backup retention** (`13:29–13:59` UTC) and `intex-r12-production` connects as least-privilege `intex_app` via Secrets Manager (`intex/r12/app-db-secret-mzpqZb`). An isolated snapshot restore (`intex-r12-s15-verify-20261202` → `intex-postgres-r12-s15-test`) was verified on December 2 (`39` tables, matching reference rows) and the temporary recovery instance was deleted.

To repeat a restore test safely:
1. Confirm authorized AWS access and record the expected temporary RDS cost.
2. Restore the latest automated snapshot into an isolated private RDS instance in `intex-r12-vpc` (`aws rds restore-db-instance-from-db-snapshot --db-instance-identifier intex-postgres-r12-restore-test --db-snapshot-identifier <snapshot-id> --db-subnet-group-name <r12-subnet-group> --no-publicly-accessible`).
3. Connect from inside `intex-r12-vpc` (read-only) and compare table row counts and sample records against `intex-postgres-r12`.
4. Delete the temporary recovery instance (`--skip-final-snapshot`) after capturing S15 evidence.

Production account, permission, and billable infrastructure changes need authorized AWS access and a recorded cost/security impact under [team instructions](../AGENTS.md). Current services and ownership questions are tracked in the [M24 cost inventory](COSTS_AND_OWNERSHIP.md). SRCA has not set a monthly budget or acquired its own domain.

## Handoff check for M27

- Bryce reviews the admin wording against implemented staff actions.
- An unfamiliar teammate follows setup, build, release verification and troubleshooting instructions, then records where they succeeded or got stuck.
- Add procedures for real admin/field features only after the relevant PR and integration test. Record reviewer, test evidence, limitations and next action in [STATUS.md](../STATUS.md) and the M27 card.
