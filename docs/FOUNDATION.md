# Three-area PERN foundation

The released INTEX brief calls for a public site, a staff admin site, and a mobile field app. They share one PostgreSQL database and one Express API. The React build serves all three from one Elastic Beanstalk environment. This keeps deployment simple while letting teammates own separate feature folders.

| Area | Browser path | Frontend | API path | Lead |
| --- | --- | --- | --- | --- |
| Public | `/` | `client/features/public/` | `/api/public/` | Matthew |
| Staff admin | `/admin` | `client/features/admin/` | `/api/admin/` | Bryce |
| Mobile field | `/field/` download page; Android app for reporting | `client/field/`, `field-app-expo/` | `/api/field/` | Jacob |
| Shared backend | — | `client/App.jsx`, `client/style.css` | `server/lib/`, `server/index.js` | Lot |

The public and admin areas use the React app; `/field/` is a static download page for the separate Android app. They share one deployment and database. Navigation uses ordinary links so direct URLs and refreshes work. Keep shared edits small and coordinate them in a PR.

PR #4 created these three starting spots on `main`. A teammate can clone the repository, run `npm ci` and `npm run dev`, then open each browser path above. All production deployments run from merges to `main` through the one GitHub Actions workflow and OIDC role. Teammates need GitHub write access, not personal AWS deploy keys.

The current file and command inventory is generated in [PROJECT_MAP.md](PROJECT_MAP.md). Running `npm run dev` or `npm run build` refreshes it; `npm run docs:check` verifies it. When architecture or deployment changes, update the written decision and status notes in the same PR. CI enforces these updates so the team instructions do not quietly fall behind the code.

See [DEPLOY.md](DEPLOY.md) for the shared release path and live environment checks.

## Optional AI assistance boundary

The proposed AI features may suggest inquiry labels and reply drafts only after the S13 allowlist and consent checks. Pure C4/C6 proposal constructors accept an injected response but do not call a provider or store a draft; their [contract](AI_INQUIRY_PROPOSAL_CONTRACT.md) records the missing safe-summary and CRM gates. `server/lib/ai-approval.js` binds a human approval to one draft revision and content hash; it never sends or publishes. The future authenticated CRM route must persist approval and audit in PostgreSQL and re-check it before any external action. Without the provider, staff continue the manual CRM workflow. See [C7/C8 draft](AI_SERVICE_AND_APPROVAL_DRAFT.md); no production AI feature is enabled.

## Data flow

```text
Field draft on device
  -> authenticated, idempotent sync
  -> PostgreSQL pending report
  -> staff review in admin
  -> approved report
  -> dated public metrics, pillar pages, and map
```

Only approved reports may supply public results. A pending, rejected, or withdrawn report must never appear in the public API. The default `GET /api/public/overview` returns `{ status: "awaiting_approved_reports", asOf: null, metrics: [] }`. When field review and its database are configured, it calculates approved, consent-eligible visit count, people served, and hours logged with an `asOf` activity date; it does not use manually entered headline totals.

The M6 map uses `GET /api/public/map`. When field review is configured, the server returns town pins with
approved, consent-eligible activities, project and pillar labels, report counts and an optional approved photo.
The public photo route rechecks report, image and guardian consent on every request. The default entry point returns the empty state. See the
[public map contract](PUBLIC_MAP_CONTRACT.md).

## Boundaries to keep

- Website Content and the public components share editorial defaults under `client/features/public/publicContent.js`. The editor's browser-local changes are read on `/admin/content-preview` only. Public visitors see the defaults and approved report data.

- The admin preview at `/admin` uses fictional data and a demonstration role selector. Drafts, consent actions and publishing affect only the browser sample. Public and field routes use their own existing data boundaries.
- The optional [local M11 rehearsal](STAFF_ACCESS_CONTRACT.md#local-staff-rehearsal) replaces that selector with
  server-verified Staff and Admin sign-in. It wires field review, CRM and university routes to an isolated
  PostgreSQL instance. Website Content remains browser-local. The default server keeps staff APIs closed.

- `/api/admin/*` and `/api/field/*` stay closed without verified staff identity. M11's nullable `staff_user.access_role` is separate from the job-title `staff_role`; the role adapter, revocable PostgreSQL session store, Cognito callback router and shared login-start limiter can be injected through `createApp({ staffAuth })` or enabled via `createRuntimeAppOptions()` when `INTEX_ENABLE_STAFF_AUTH=true` and all required HTTPS/CSRF/Cognito settings are present. By default, `createRuntimeAppOptions()` returns `{}`. Cookie-backed writes require an exact HTTPS origin and session-bound CSRF token. Hosted Sign Out revokes the app session, then navigates through Cognito `/logout` to clear its browser session. See [the Cognito setup](COGNITO_STAFF_SETUP.md).
- Design the database in the IS 402 3NF workbook and ERD before committing migrations. Use PostgreSQL and parameterized SQL. Keep credentials in environment settings and AWS Secrets Manager, never in source control.
- Field work must support local drafts, retryable photo uploads, idempotent sync, and explicit conflict handling. Do not treat an online indicator as offline support. Test 10 photo reports in airplane mode before claiming the field app works.
- Keep in-country screens lightweight: under 1 MB first load and readable within 5 seconds on slow 3G. Compress and resize images on upload. Avoid video on those screens.
- Record consent for stories and photos and support withdrawal. Public data must exclude beneficiary details and unapproved locations.
- The optional AI input boundary is `server/lib/ai-inquiry-input.js`. It projects only fixed inquiry/category labels and requires separate AI-use consent; it does not forward free-text messages, contact details, beneficiary data, locations or photos. This structured payload cannot support content-based triage or personalized replies without a separately reviewed safe-summary contract. It has no provider wiring. A future server adapter must load consent from trusted storage and inspect the final outbound request before enabling AI features.

## Suggested next branches

Ownership note (November 30, 2026): live Trello card assignments take precedence over these area-level suggestions. M11 secure staff login/MFA/roles is assigned to Lot; Bryce integrates that shared boundary into admin workflows. Consult [TEAM_START](TEAM_START.md) and [SOURCE_INDEX](SOURCE_INDEX.md) before choosing work.

1. **Matthew:** build public page components and accessible brand system in `client/features/public/`; keep impact figures sourced from the approved-results API.
2. **Bryce:** build staff/admin review components in `client/features/admin/` and `server/routes/admin.js`, integrating Lot's shared sign-in/MFA/role boundary. Keep the closed response until the full guard is ready.
3. **Jacob:** build the Android app's device-local drafts and sync state machine in `field-app-expo/` and `server/routes/mobile-reports.js`. Use stable client-generated IDs and an idempotency key for retries. The `/field/` browser route only provides installation guidance.
4. **Lot:** coordinate the 3NF schema, migrations, API contracts, and public approved-results query. Review cross-area changes and protect the deployment path.

For each feature, open a branch, add only the relevant files, run `npm test` and `npm run build`, and open a PR for CI; see [the PR workflow](PR_WORKFLOW.md). Do not modify the same shared file in parallel without coordinating.

## Field review integration slice

### Android report sync (M20)

The Android client posts a stable ID and report body to `POST /api/field/reports` using a Cognito access token. Apply migration 020 after the staff role migrations. The server verifies that the token proves password and email MFA for the session and includes `field-staff` or `field-admins`. Cognito must confirm the same subject and email MFA enrollment, and PostgreSQL must map the subject to an editor or admin role. Keep the pool's email MFA requirement enabled.

The endpoint returns 201 after committing the report and its creation audit together, 200 for an identical replay by the same staff subject, and 409 when an ID is reused with different data or by another subject. Mobile submissions land in the private Field Reports inbox. The admin-only `POST /api/admin/reports/mobile/:id/review` accepts a decision by itself. `GET /api/admin/reports/mobile?view=past` lists reviewed originals without a linked staff report. Reviewer metadata is excluded from intake duplicate comparisons. Capture consent from the app is visible to staff. Private review copies sync by report ID and photo position, and public content still follows the separate publication consent rules.

Staff invitations are an opt-in admin-only route at `/api/admin/staff`. An authenticated admin creates the Cognito user and `field-staff` group membership, then records the server-side `editor` or `admin` role and audit event in PostgreSQL. Public self-registration remains disabled. See [staff invitations](STAFF_INVITATIONS.md) for the activation gate and partial-failure handling.

On the Android app client in Cognito, allow `openid`, `email`, and `aws.cognito.signin.user.admin`, and request those scopes in the Android build, including after token refresh. The last scope lets the API call Cognito GetUser with the user's access token. Sign out and sign back in if the device has a session issued before the new scope was added.

After team review, use the new Oregon environment and apply the schema through the team's migration process. Confirm HTTPS to the API, provision the demo staff mapping, and verify on a fresh Android sign-in that Cognito supplies the required email MFA claims, including after token refresh. Treat missing claims as a deployment blocker. Set `MOBILE_COGNITO_USER_POOL_ID` and `MOBILE_COGNITO_APP_CLIENT_ID` on the server. Set `MOBILE_REPORT_SYNC_ENABLED=true` only after these prerequisites. Without the flag, field routes continue returning 503. Verify an offline demo report survives restart, syncs after reconnect, and produces exactly one inbox row attributed to the demo staff account. Leave the public DNS change to the R12 cutover.

The optional field review wiring in `createApp` needs a PostgreSQL connection and Lot's server-side session and MFA
middleware. It must verify revocation and enforce the agreed CSRF protection before writes. The default app passes
neither and continues to return the existing closed response for private routes.

- `GET /api/admin/reports` returns up to 50 reports, with pending first, plus a full pending count, server-calculated
  permissions, metrics, photo IDs, and consent records. The staff API can show source GPS for mobile records.
  The approved and rejected views use the same pagination and sorting as the combined Past reports list.
  The details show the visit date and the submission timestamp separately. Matched Android reports use
  the original sync time for the submission timestamp.
  `GET /api/admin/reports/options` supplies the catalog of projects, categories, report types, metrics, and cities.
- Editors and admins can `POST /api/admin/reports` with an ID for deduplication, project, type, date, activity,
  city, one or more categories, metrics, and notes. The server assigns coordinates from the city catalog, resolves
  the verified staff subject to `staff_user.auth_subject`, and saves the report as Pending. An unmapped subject
  prevents creation. Update the staff mapping through the reviewed account integration.
- Admins can `PATCH /api/admin/reports/:id` using the same fields and a current revision. Passing a null city
  keeps existing coordinates for a mobile-sourced report. Edits create a new revision and require fresh approval.
  `DELETE /api/admin/reports/:id` with a current revision removes the report from review and public results while
  retaining the database record, deletion actor and time. `POST /api/admin/reports/:id/review` requires a current
  revision and an approved or rejected decision. An approval can include a separate 240-character
  `publicMapSummary`. A conflicting or stale action returns 409.
- The configured `GET /api/public/overview` projects a count of reviewed field visits and sums allowlisted
  `People Served` and `Hours Logged` values from `field_entry_metric`. It returns the latest included activity
  date and excludes rejected, pending, deleted, and consent-ineligible reports. Story entries require current
  whole-report consent across headline totals, map pins and pillar activity. Revenue and employee totals are
  not approved headline metrics. The configured public map groups approved activity by town.
- For local tests, load the IS 402 reset SQL into a disposable PostgreSQL database, apply field migrations 001,
  002, 004 and 005, and set `INTEX_REVIEW_TEST_DATABASE_URL` before running `node --test server/routes/field-review.test.js`.
- Jacob's M19–M21 client can use the existing `field_entry`, `field_entry_metric`, `entry_photo`, and
  `entry_person_consent` tables and stable `client_entry_uuid` as the shared handoff. The new activity, city
  and category fields preserve backwards compatibility for rows with only a project pillar and field GPS.
  Mobile sync, uploads, pillar pages and public media still need their implementations and team review.

The city catalog is a starter set of populated places from [GeoNames](https://www.geonames.org/SB/largest-cities-in-solomon-islands.html).
City centers are approximate. The map reads the city catalog and keeps source GPS private.

## Inquiry intake and CRM lookup

The production entry point may mount the public inquiry router only when `INTEX_ENABLE_CRM_INTAKE=true` and `INQUIRY_RATE_LIMIT_KEY` is a protected, shared value of at least 32 bytes. Without both, the form stays closed. Before enabling this on R12, verify migrations 003 and 011 on the target database and use a clearly labeled test inquiry for R9 evidence. This flag does not open private CRM routes or staff sessions.

The authenticated CRM inquiry detail includes the recorded source page, contact consent, newsletter
request, pillars, types of support, and conditional giving range or university program. These are
per-inquiry fields. A newsletter request here is distinct from the contact’s saved preference.


- `GET /api/inquiries/status` drives Contact form availability. `POST /api/inquiries` accepts the form JSON
  and an `Idempotency-Key` header when intake is enabled. It acknowledges only committed submissions.
- Enabling intake now also requires `crm.rateLimiter`. The PostgreSQL adapter in
  `server/lib/inquiry-rate-limit.js` needs a shared random key (at least 32 bytes) from a protected setting
  and migration 011. It applies global and normalized-email sliding windows before validation or persistence,
  returning 429 with `Retry-After` on a burst and 503 if the store fails. The default entry point supplies
  neither intake nor a limiter, so production remains closed until the database and deployment handoff.
- The normalized email identifies a contact, with one inquiry per message. Reusing a key for the same submission
  returns the original acknowledgment. Reusing it with changed details returns 409. The public response
  contains no contact record or information about whether a contact already existed.
- `GET /api/admin/crm/contacts` returns a recent list of at most 50 contact records and their latest inquiry.
  The existing server role guard requires a verified admin, editor, or viewer session. The preview role
  selector does not grant API access.
- `POST /api/admin/crm/contacts/search` accepts the same directory filters and a literal, case-insensitive
  `search` term for the contact's name or primary email. The browser sends the search term in JSON to
  keep it out of request URLs. The active directory export applies the same search and filters.
- For a local integration rehearsal, load the IS 402 setup into a disposable PostgreSQL database and apply
  `db/migrations/003_inquiry_retry_key.sql`. Point `INTEX_CRM_TEST_DATABASE_URL` at it and run
  `node --test server/routes/crm.test.js`. `createApp({ crm: { pool, intakeEnabled: true, verifyStaff } })`
  wires the integrated handlers. Normal entry points leave them disabled pending the M11 and S6 handoffs.

## Sprint follow-up integration

- Migration 006 adds CRM relationship revisions, a durable audit table and `inquiry_due_at`. Type and
  pillar must match the same inquiry when combined. Admin export uses the same filters, caps the file at
  5,000 contacts and records an audit event before returning the CSV. Staff can mark the first human response.
- Migration 022 extends migration 006's audit table in place: it preserves JSON events and adds an identity
  key plus generated, indexed event fields. The audit store records only the sanitized event contract. CRM,
  site-content, story and field-review writers name their insert columns; field-report edits and review
  actions commit with audit records. Apply 022 after 006 before enabling protected production writes.
- Migration 007 adds actor attribution for field consent. Editors and admins can record consent against a
  pending report or an attached photo, and can withdraw extant consent. A granted record for a child requires
  a named guardian and affirmation. The public map, pillar pages and metrics suppress affected reports.
- `GET /api/admin/reports/metrics` returns pending and approved counts through the verified staff guard.
  `GET /api/public/pillars` returns up to five recent public activities per pillar from approved revisions,
  including multi-pillar reports. The default app returns an empty pillar result.
- Apply migrations 001 through 007 to the disposable IS 402 test database before running the CRM and field
  integration tests. Production activation stays separate from this sprint review.
### University project board (S2)

- Migration `008_university_project_board.sql` adds `university_problem` and `university_application`. One
  problem has many applications. Each application stores that team's submitted details. The problem references
  the staff who drafted and published it. An alternate key on problem and normalized email prevents duplicate
  applications from the same contact for that problem.
- `createApp({ university: { pool, verifyStaff, intakeEnabled } })` is the server wiring contract. The default
  entry point keeps private routes closed and reports the board unavailable to the public. Use the real M11
  session and MFA adapter for staff operations. Review the 3NF workbook and ERD with the database owner,
  apply the migrations, and configure shared public abuse controls before activation.
- Migration `009_university_application_reviews.sql` adds one optional review per application. Its primary key
  references the application, and scorer and approver reference staff. The record holds the rubric version and
  four criteria. The API calculates the total and keeps approval attribution and the revision in PostgreSQL.
- The verified staff application queue returns the review with each application. Only administrators can save
  scores using `PUT /api/admin/university/problems/:id/applications/:applicationId/score` and approve a saved
  score using `POST /api/admin/university/problems/:id/applications/:applicationId/approve`. Pass revision 0
  for initial scoring and the saved revision for later writes. Stale writes return 409. Approval locks the
  score and makes the approved application available to C2.
- Migration `010_university_milestones.sql` links milestones to the application review. An approved team can
  have multiple milestones, each with separate progress report and funding release histories. Foreign keys
  preserve the application, milestone and recorder links. Lot reviews this schema with the workbook and ERD.
- The staff-only milestone API under `/api/admin/university/problems/:id/applications/:applicationId/milestones`
  verifies approval and project membership before serving or accepting records. Editors and admins can
  create milestones, change status with the current revision, and append progress reports. Only admins
  can append funding release records. The amount is an exact SBD decimal and the accounting reference is
  unique per milestone irrespective of capitalization. These records have no payment-provider integration.
- For the local PostgreSQL integration test, apply migrations 001 through 010 to a disposable IS 402 database
  and give a fixture staff row the auth subject `test-staff`. Run with `INTEX_UNIVERSITY_TEST_DATABASE_URL`.
  Use a separate test database from the field review suite, which changes its fixture staff subject.

### Admin workspace workflow

- Apply migration `035_named_website_page_drafts.sql` before using named page drafts and replacement images with shared storage. In Website Content, edit a section and save with a name. In **Page drafts**, open a draft to compare changes and preview only that submission. Select drafts individually or select all, then choose **Approve selected** and confirm. A batch with conflicting field values stays pending for separate review.
- Click an editorial image in the live editing preview to reach its upload control. Choose a JPG, PNG, or WebP and record permission before saving. The existing image is the default. Withdraw permission from the published image control when it must be removed from the public page and saved history. Story and report photos use their existing workflows.

- Apply migration `021_website_stories.sql` before enabling database-backed stories. Configure
  `createApp({ websiteStories: { pool }, staffAuth })` with the existing verified staff session adapter.
  The loopback rehearsal can supply its own verifier through `websiteStories.verifyStaff`.
  Verify the signed-out public feed and photo routes separately from the protected admin endpoints.
- Production uses `INTEX_ENABLE_WEBSITE_STORIES=true` only alongside `INTEX_ENABLE_STAFF_AUTH=true`.
  The default runtime leaves stories disabled. Verify the R8 base schema, migration 021, a real
  enrolled staff account, and HTTPS admin publication before enabling this flag on R12. The disabled
  runtime returns `available: false` on the public feed and `story_storage_not_configured` to the
  editor. Browser-only story drafts are limited to a local rehearsal or demo.
- Editors can see their own unpublished stories. Admins review a saved revision before publishing.
  Draft changes leave the existing public story visible until approved. Current publication and approved
  JPEGs are public, while permission records, private drafts and raw storage remain behind staff authorization.
  Photo withdrawal removes the image from publication and draft copies. Stories with no approved image
  render as text, and a failed public feed refresh clears the previously loaded story display.
  Story writes use the existing staff audit table. Manual content supports up to three photos per story.
  Report-linked material and durable version restore are separate. Existing browser drafts remain in local
  storage. Preview demo data is seeded separately from the migration.

- [CRM data operations](CRM_DATA_OPERATIONS.md) maps M14 permissions and operations to the normalized tables.

- Migration 016 adds private JPEG attachments, persisted key results, and CRM note drafts. Rehearsal and full
  integration checks should apply it after migrations 001–015. Admins configure manual progress or counts
  and measurements from approved, undeleted field reports in a date range with an optional project filter.
- The pending report queue and past reports are separate paginated views. Bulk approval uses a snapshot of
  report IDs and revisions. It approves the entire selection and writes review records only if all selected
  reports are still pending. The staff-only `GET /api/admin/crm/inquiries/new` returns `awaiting`, the
  total number of unanswered inquiries, and `inquiries`, a preview of up to five contacts. A dashboard
  inquiry links to its actual CRM contact.
- The workspace helper answers built-in questions and opens existing forms. Its Staff CRM path can save a
  proposed note, and only the admin approval endpoint can apply it. It uses no external model provider.
- Staff Website Content access is limited to their own new homepage post drafts in the browser preview.
  Admins review them, edit pages, and publish to the preview. An approved-report handoff copies public-facing
  details and links eligible photos through a private endpoint that rechecks consent. Notes, names, and exact
  coordinates are excluded. The preview and its drafts remain browser-local.

### Android reports in staff review

- With field review and mobile sync enabled, verified staff can read pending Android submissions
  at `GET /api/admin/reports/mobile`. Admin Field Reports shows these as **Reports from Field Notes**
  under Reports awaiting review, with a separate page list and the original Android report ID.
- Migration 033 adds private review-photo storage to the mobile receipt from migration 020. Grant the
  app role SELECT, INSERT and UPDATE(position) on `mobile_report_photo`. The submitting account can
  PUT a JPEG or PNG to `/api/field/reports/:id/photos/:position` (browser sessions use `/api/field/web`).
  Replaying the receipt returns completed positions. Admins fetch each photo separately at
  `/api/admin/reports/mobile/:id/photos/:position`. New submissions that declare photo sync wait for
  all files before approval. Older count-only reports remain reviewable and can receive photos later.
- Approve and Deny save the decision in one click and open Past reports. Approval uses the submitted
  project, town and pillar when they match the catalog and the report can be carried into the staff report
  schema. If it cannot, Past reports keeps the approved original private, including cases with
  unsupported measurements or missing evidence consent. Denial keeps the original private and the
  admin can review it in Past reports without entering a reason. Matched reports use the catalog
  town center and the existing public consent rules. The public map uses a report-type label.
- Apply migration 026 after 020 before deploying the admin matching workflow. It adds the unique
  source link and reflects field review decisions in subsequent Android sync responses. Rehearse
  against a migrated disposable local database by setting `INTEX_ANDROID_REVIEW_TEST_DATABASE_URL`
  and running `node --test server/routes/android-report-review.test.js`.

### Shared website page content

- On R12, enable page publishing with `INTEX_ENABLE_WEBSITE_CONTENT=true` only after the R8 base schema,
  staff-auth and audit dependencies, and migration 018 are installed. This switch requires
  `INTEX_ENABLE_STAFF_AUTH=true`; the story flag controls a separate workflow. Verify a private admin draft,
  then publish and check the new copy in a signed-out session. Browser preview drafts stay in their browser.
- Migration 018 adds field-keyed draft and publication tables, staff attribution, and one revision counter
  to serialize edits. The runtime supplies the PostgreSQL pool and the verified staff/MFA session
  adapter. Writes require an admin and the session's same-origin CSRF token. With page content disabled,
  the admin write routes stay closed and the public site renders its bundled defaults.
- Admins can save and preview shared text, approved links and business profile fields. Publishing commits
  the active draft set and audit event together using the existing migration 006 audit layout.
  The private editor and public read bypass caching. `GET /api/public/site-content` returns committed
  overrides for current fields. Retired fields from the old About and Our Work layouts remain stored.
  The About title card can use a reviewed library image or its original photo. Uploaded sample images
  remain browser-preview data. The three existing approved business profiles can have their summary and
  narrative edited here. Their status, dates, measurements and consented media come from the business data.
- Apply migration 029 to enable shared page version history. It captures the existing publication as
  the starting version. Publishing and restoring record a snapshot in the same transaction as the
  public changes and audit. An admin can preview the latest twenty versions and restore an earlier
  one when there are no outstanding page drafts. The restore becomes a new version. Deployments without
  migration 029 can continue saving and publishing pages while shared history is unavailable.
- If shared storage is unavailable, signed-in production admins see an error.
- Set `INTEX_SITE_CONTENT_TEST_DATABASE_URL` to a fresh disposable local database with the base schema
  and migrations through 028 applied to run the publication integration test. The test applies migration
  029 itself, creates fictional roles and sessions, saves all shared fields and restarts the app against
  the same database.
