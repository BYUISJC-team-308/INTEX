# Three-area PERN foundation

The released INTEX brief calls for a public site, a staff admin site, and a mobile field app. They share one PostgreSQL database and one Express API. The React build serves all three from one Elastic Beanstalk environment. This keeps deployment simple while letting teammates own separate feature folders.

| Area | Browser path | Frontend | API path | Lead |
| --- | --- | --- | --- | --- |
| Public | `/` | `client/features/public/` | `/api/public/` | Matthew |
| Staff admin | `/admin` | `client/features/admin/` | `/api/admin/` | Bryce |
| Mobile field | `/field` | `client/features/field/` | `/api/field/` | Jacob |
| Shared backend | — | `client/App.jsx`, `client/style.css` | `server/lib/`, `server/index.js` | Lot |

The app areas are currently routes within one React app, not separate deployments or databases. Navigation uses ordinary links so direct URLs and refreshes work through the Express fallback. Keep shared edits small and coordinate them in a PR.

PR #4 created these three starting spots on `main`. A teammate can clone the repository, run `npm ci` and `npm run dev`, then open each browser path above. All production deployments run from merges to `main` through the one GitHub Actions workflow and OIDC role. Teammates need GitHub write access, not personal AWS deploy keys.

The current file and command inventory is generated in [PROJECT_MAP.md](PROJECT_MAP.md). Running `npm run dev` or `npm run build` refreshes it; `npm run docs:check` verifies it. When architecture or deployment changes, update the written decision and status notes in the same PR. CI enforces these updates so the team instructions do not quietly fall behind the code.

See [DEPLOY.md](DEPLOY.md) for the shared release path and live environment checks.

## Data flow

```text
Field draft on device
  -> authenticated, idempotent sync
  -> PostgreSQL pending report
  -> staff review in admin
  -> approved report
  -> dated public metrics, pillar pages, and map
```

Only approved reports may supply public results. A pending, rejected, or withdrawn report must never appear in the public API. The current `GET /api/public/overview` returns `{ status: "awaiting_approved_reports", asOf: null, metrics: [] }`; it is a real empty state, not seeded impact data. Replace it with a database query only after the schema and approval flow exist.

The M6 map shell uses `GET /api/public/map`, which currently returns an empty approved-report state. See [the proposed public map contract](PUBLIC_MAP_CONTRACT.md) for safe location and consent rules before wiring real rows. The browser filter is an extra guard, not a replacement for server-side filtering.

## Boundaries to keep

- Website Content and the public components share editorial defaults under `client/features/public/publicContent.js`. The editor's browser-local changes are read on `/admin/content-preview` only. Public visitors see the defaults and approved report data.

- The admin preview at `/admin` uses fictional data and a demonstration role selector. Drafts, consent actions and publishing affect only the browser sample. Public and field routes use their own existing data boundaries.

- `/api/admin/*` and `/api/field/*` return 503 with `Cache-Control: no-store` until staff authentication is integrated. Add real MFA, sessions, role checks, and audit logging before opening either area. The frontend pages are structural shells and must not display sensitive data.
- Design the database in the IS 402 3NF workbook and ERD before committing migrations. Use PostgreSQL and parameterized SQL. Keep credentials in environment settings and AWS Secrets Manager, never in source control.
- Field work must support local drafts, retryable photo uploads, idempotent sync, and explicit conflict handling. Do not treat an online indicator as offline support. Test 10 photo reports in airplane mode before claiming the field app works.
- Keep in-country screens lightweight: under 1 MB first load and readable within 5 seconds on slow 3G. Compress and resize images on upload. Avoid video on those screens.
- Record consent for stories and photos and support withdrawal. Public data must exclude beneficiary details and unapproved locations.

## Suggested next branches

Ownership note (November 30, 2026): live Trello card assignments take precedence over these area-level suggestions. M11 secure staff login/MFA/roles is assigned to Lot; Bryce integrates that shared boundary into admin workflows. Consult [TEAM_START](TEAM_START.md) and [SOURCE_INDEX](SOURCE_INDEX.md) before choosing work.

1. **Matthew:** build public page components and accessible brand system in `client/features/public/`; keep impact figures sourced from the approved-results API.
2. **Bryce:** build staff/admin review components in `client/features/admin/` and `server/routes/admin.js`, integrating Lot's shared sign-in/MFA/role boundary. Keep the closed response until the full guard is ready.
3. **Jacob:** build the installable PWA, device-local drafts, and sync state machine in `client/features/field/` and `server/routes/field.js`. Use stable client-generated IDs and an idempotency key for retries.
4. **Lot:** coordinate the 3NF schema, migrations, API contracts, and public approved-results query. Review cross-area changes and protect the deployment path.

For each feature, open a branch, add only the relevant files, run `npm test` and `npm run build`, and open a PR for CI; see [the PR workflow](PR_WORKFLOW.md). Do not modify the same shared file in parallel without coordinating.

## Field review integration slice

The optional field review wiring in `createApp` needs a PostgreSQL connection and Lot's server-side session and MFA
middleware. It must verify revocation and enforce the agreed CSRF protection before writes. The default app passes
neither and continues to return the existing closed response for private routes.

- `GET /api/admin/reports` returns up to 50 recent reports, with pending first, plus the full pending count and a
  server-derived review permission. Verified admins, editors, and viewers can read.
- `POST /api/admin/reports/:id/review` accepts `{ decision: "approved" | "rejected" }` from an admin. A pending report
  is changed exactly once and the reviewer is recorded atomically. A missing or already reviewed report returns 409.
- The configured `GET /api/public/overview` projects a count of reviewed field visits. It excludes rejected, pending,
  and consent-ineligible reports. Map and pillar integration require an approved public location and media contract.
- Apply `db/migrations/001_photo_consent_scope.sql` and `002_field_entry_review.sql` to the agreed 20-table schema
  after review. The second migration adds an operational review table. The setup script used for the IS 402 examples
  is a reset script for disposable databases. Use `INTEX_REVIEW_TEST_DATABASE_URL` against local PostgreSQL to run
  `node --test server/routes/field-review.test.js`.

## Inquiry intake and CRM lookup

- `GET /api/inquiries/status` drives Contact form availability. `POST /api/inquiries` accepts the form JSON
  and an `Idempotency-Key` header when intake is enabled. It acknowledges only committed submissions.
- The normalized email identifies a contact, with one inquiry per message. Reusing a key for the same submission
  returns the original acknowledgment. Reusing it with changed details returns 409. The public response
  contains no contact record or information about whether a contact already existed.
- `GET /api/admin/crm/contacts` returns a recent list of at most 50 contact records and their latest inquiry.
  The existing server role guard requires a verified admin, editor, or viewer session. The preview role
  selector does not grant API access.
- For a local integration rehearsal, load the IS 402 setup into a disposable PostgreSQL database and apply
  `db/migrations/003_inquiry_retry_key.sql`. Point `INTEX_CRM_TEST_DATABASE_URL` at it and run
  `node --test server/routes/crm.test.js`. `createApp({ crm: { pool, intakeEnabled: true, verifyStaff } })`
  wires the integrated handlers. Normal entry points leave them disabled pending the M11 and S6 handoffs.
