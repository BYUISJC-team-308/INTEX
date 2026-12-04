# Team operator runbook (M27)

Checked against repository `main` (`c4c5c50`) and live `intex-r12-production` on December 2, 2026. Bryce should review the admin procedures; an unfamiliar teammate must follow the setup and troubleshooting steps before M27 can be accepted.

## Start the project

1. Obtain access to [the team repository](https://github.com/BYUISJC-team-308/INTEX), then clone it and use Node.js 22. Open that checkout as the Codex project. Read [team startup](TEAM_START.md), [source index](SOURCE_INDEX.md), and your live Trello card.
2. From the repository root, run `npm ci`, then `npm run dev`. Open `http://localhost:5173/` for the public site, `/admin` for the staff shell, and `/field/` for the Android Field Notes download and installation page. The local Express API runs on port 3000.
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
| `POST /api/field/reports`; legacy `POST /api/field/web/reports` | HTTP 401 when signed out, or 503 if intake is unconfigured | Android uses bearer authentication. The legacy browser endpoint remains for old clients, but `/field/` serves no report form. |
| `/`, `/admin`, `/field/` | HTTP 200 | Public site, staff portal, and Android Field Notes download page. |

The source of truth for these responses is `server/index.js` and `server/routes/`. Avoid entering real beneficiary PII or unconsented photos. Known limitations: Field Notes photo transfer and staff conflict selection are pending, `C10`/`S7` real outbound email is incomplete (no SRCA-owned sender domain), `intex.3-08.is404.net` is an instructor-owned class hostname, and SRCA has not set a monthly budget.

## Release and verify

1. Work in a feature branch and push a PR. Inspect the diff, then enable GitHub auto-merge (squash) or merge it yourself after the required up-to-date `check` job passes. This includes workflow and toolchain changes; see [the PR workflow](PR_WORKFLOW.md). A green PR check alone does not deploy.
2. A merge to `main` starts [GitHub Actions deployment](https://github.com/BYUISJC-team-308/INTEX/actions/workflows/deploy.yml) to `intex-r12-production` Elastic Beanstalk in AWS `us-west-2`. The workflow builds, uploads a version, updates the environment, checks its version against the merge commit, then probes `/api/health` and `/api/db-health` over HTTPS. Teammates deploy through GitHub; individual AWS keys are not required.
3. After the deploy job is green, open the [public HTTPS site](https://intex.3-08.is404.net/) and its `/admin`, `/field`, `/api/health`, `/api/db-health`, and `/api/public/overview` paths. Confirm expected behavior for the feature changed, including denied access where applicable. Record the Actions run, commit, observed URLs and test results in the handoff. Do not infer database or feature success from `/api/health` alone.
4. If `check` or `deploy` fails, open that job's log first. For deployment problems, inspect Elastic Beanstalk `intex-r12-production` health, events and deployed version in `us-west-2`. Compare the version to the merge commit. If it is old, report a failed release. Re-run a failed job only after identifying the cause. The workflow supports retrying the same commit without recreating its application version.

Apply database migration 032 before rehearsing business-hours matching in Field Reports. Browser intake shares the existing mobile sync configuration and verified staff web session. See [deployment details](DEPLOY.md) and [the R12 migration record](R12_DEPLOYMENT.md). On December 2, `intex.3-08.is404.net` was cut over to `intex-r12-production.us-west-2.elasticbeanstalk.com` (two-AZ ALB in `10.20.0.0/16` with `us-west-2` ACM HTTPS and port-80 `301` redirect). GitHub Actions deploys directly to `intex-r12-production`.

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

## Staff portal access, Website Content editing, and security headers

### Finding internal staff portals (omitted from the public footer)

Staff portal links are intentionally omitted from the public footer and from `robots.txt` (both routes return `X-Robots-Tag: noindex, nofollow` and `<meta name="robots" content="noindex, nofollow">`). Staff should bookmark:

- **Staff Admin Portal:** `https://intex.3-08.is404.net/admin`
- **Field Reporting App:** `https://intex.3-08.is404.net/field`

Hiding links only slows casual discovery; real access control is enforced by Cognito password + Email-OTP MFA (`us-west-2_R3bK8iICf`), PostgreSQL-backed login rate limiting (`server/routes/staff-login.js`, returning `429` + `Retry-After` on bursts), server-side `staff_user.access_role` checks, and `HttpOnly; Secure; SameSite=Strict` `__Host-intex_staff` session cookies. Future hardening option: restrict `/admin` at the edge with IP allowlisting or Cloudflare Access (not implemented in this pass).

### What staff can edit in Admin → Website Content

Admins edit drafts privately in `/admin#website-content`, preview changes, and publish to PostgreSQL (`website_page_publication`, audited in `staff_audit_event`). Editors can draft stories; viewers are read-only. Leaving optional fields blank hides their elements on the public site.

1. Select a page, make the edit and choose **Save draft**. Enter a name for the draft.
2. In **Page drafts**, use **Preview draft** to open that submission and **Details** to compare each change. Select the drafts you want to publish and choose **Approve selected**. Check the published result while signed out.
3. Use **Make a post** to draft a blog post for About, a business post, or an open-ended university problem with a rubric. Admins publish selected posts from **Review post drafts**. Open **Edit posts** to manage saved drafts and published work.
4. When migration 029 is installed, use **Version history** to preview an earlier version. Clear or publish saved drafts before confirming a restore. Restoring updates the public site and records a new version.

In **Field Reports**, open a pending entry and confirm approval or rejection. Use **Past reports** to filter Approved and Rejected entries. The visit date and submission timestamp are separate. Matched Android entries show the original sync time.

In **CRM → Contact directory**, choose Individuals, Investors & funders, or Organizations & universities. Search by name or primary email and combine the search with filters. Use **Reply by email** on a consented inquiry to open your email app, and choose **Log response** after replying. Use **Save note** for internal notes. Migration 036 enables separate Partner and Donor statuses. Open a profile to manage **Related contacts**. Admins can export the filtered active directory. Exports are recorded in the audit log.

| Public page | Editable in Admin → Website Content & Dedicated Managers | Not editable here (and why) |
| --- | --- | --- |
| **Home (`/`)** | Page title & meta description, hero headline/supporting line/swappable photo/alt text/focal point/scrim, intro text/photo/caption, program baseline totals (`105`, `977`, `110`, `65`, `600+`), three pillar labels/thumbnails/focal points, Honiara map base pin, optional wide photo band, closing CTA | Live approved field-report metrics & map pins (come strictly from approved field reports via `/api/public/overview` & `/api/public/map`) |
| **About (`/about`)** | Page title & meta description, title card fields, Who runs the work, Solomon Islands context & photo, Our people photo/focal/caption/optional founders & board, pillar descriptions/photos/focal points/optional team blurbs, Recent updates heading, how needs are found, closing CTA | Update posts are managed separately |
| **Our Businesses (`/businesses`)** | **Admin → Businesses** (`#businesses`): create, edit, reorder, publish/unpublish, and archive business cards & profile pages (status, pillar, summary, how it works, location, optional start date/employees, photos, preview). Page banner & intro text live in Website Content. | Financial numbers require explicit approved dates/sources |
| **University Projects (`/university-projects`)** | **Admin → University** (`#university`): create, edit, publish/close/archive open problems, create/edit/duplicate/archive **Review rubrics**, attach rubrics to projects, and toggle optional public rubric display (`"How we review applications"`). Page title, intro, steps, constraints, funding range, and deadline live in Website Content. | Sample projects are excluded automatically in production |
| **Updates (`/updates`, `/updates/:slug` & About recent updates)** | **Admin → Updates** (`#updates`): create, edit, preview (with and without cover image), publish, unpublish, withdraw, restore versions, and admin-only **Remove all sample posts**. **Replace sample posts with real updates before launch.** | Publishing blocks any photo missing alt text or with `pending`/`withdrawn` consent |
| **Contact (`/contact`)** | Page title & meta description, banner image/graphic, headline, lead, optional named staff contact (empty = hidden), unavailable fallback notice | Form validation, honeypot, and rate limiting (code-enforced) |
| **Accountability (`/accountability`)** | Page title & meta description, banner image/graphic, verified financial-oversight summary, published Company Profile, governance summary, explicit unavailable-records notice, and 3 editable document slots (title, date, link/file) | The supplied Company Profile does not contain an annual report, audited financial statements, detailed spending totals, constitution, bylaws, or separate governance records; the page says so rather than inventing them |
| **Privacy Policy (`/privacy`)** | Page title & meta description, banner image/graphic, headline, subtitle, Last updated date, all policy sections, optional privacy contact email (falls back to Contact form when empty) | None (all text is editable; draft reviewed by SR and C/instructor before final legal use) |
| **Photo Credits (`/credits`)** | Page title & meta description, banner image/graphic, headline, subtitle, optional additional attribution note | Structured file/license registry (`client/features/public/imageCredits.js` & `docs/IMAGE_CREDITS.md`) |
| **Shared (Header, Footer & Mission)** | Mission statement, organization name/location/year, navigation labels, header CTA button, footer headings/labels (footer intentionally omits Businesses, University projects, `/admin`, and `/field`) | Short name constant (`ORG_SHORT_NAME` in `server/lib/org-brand.js` — one-line edit + `node scripts/update-org-short-name.js`) |

### Editorial images

Use an existing approved library image or click an editorial image in the preview to reach its upload field. The editor prepares a bounded JPEG and requires recorded photo permission, including guardian consent when needed. With migration 035, approved uploads are stored in PostgreSQL and become public after draft approval. Use **Withdraw photo consent** to remove a published upload from current content and saved history.

### Checking security headers on production

Express sets security headers in `server/lib/security-headers.js` (`trust proxy` enabled for ALB `X-Forwarded-Proto`):

```bash
curl -sI https://intex.3-08.is404.net/
curl -sI https://intex.3-08.is404.net/admin
curl -sI https://intex.3-08.is404.net/field
```

Expected headers:
- `Strict-Transport-Security: max-age=15552000` (no `includeSubDomains` or `preload` on the shared class hostname)
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY` (`SAMEORIGIN` only on `/admin/content-preview` for the admin editor iframe)
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), payment=(), geolocation=()` (with `geolocation=(self)` on `/field*`)
- `X-Robots-Tag: noindex, nofollow` on `/admin*`, `/field*`, `/api/admin*`, `/api/field*`, `/api/auth*`, `/api/staff*`
- `Content-Security-Policy` (or `Content-Security-Policy-Report-Only` while verifying zero violations across public, admin, and field)

## Handoff check for M27

- Bryce reviews the admin wording against implemented staff actions.
- An unfamiliar teammate follows setup, build, release verification and troubleshooting instructions, then records where they succeeded or got stuck.
- Add procedures for real admin/field features only after the relevant PR and integration test. Record reviewer, test evidence, limitations and next action in [STATUS.md](../STATUS.md) and the M27 card.
