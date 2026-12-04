# Status

## Website Content navigation and updates feed

University Projects is available through Website Content and old admin links still work. Blog posts use the existing Updates layout and share its newest-first feed. Business posts keep their destination and existing university posts remain available.

## Temporary TA sign-in

Added an opt-in sign-in on the live admin application for a single Cognito subject and a fixed deadline of up to seven days. Activation requires migration 039, the separate Cognito pool and a mapped admin account. Production staff sign-in continues to require email MFA.

## Super Admin permissions

Verified Super Admins inherit Admin permissions even when their stored role is Editor or Viewer. The staff identity regression test covers the Admin guard, the verified Super Admin flag, and the MFA requirement.

## Enable University Projects Admin Tab & Public Intake (S3/C2) — December 3, 2026

Restored `UniversityBoard` (`#university`) in `AdminApp.jsx` and wired `INTEX_ENABLE_UNIVERSITY` in `server/lib/runtime-config.js` (with unit test coverage in `runtime-config.test.js`) so both `/admin#university` and `/university-projects` operate end-to-end for `S3` (rubric scoring & approval) and `C2` (milestone tracking & funding releases).

## Client-language public page revision — December 3, 2026

The Home, About, and Updates defaults now follow the client presentation **Solomon Rise & Care - BYU IS Students**. The three public focus areas are **Education**, **Clean water & shelter**, and **Job creation**. The Home and About copy uses the presentation's mission, who-we-serve, needs-assessment, Orchard Charities, food-support, and job-first language. The About education chapter uses the consent-confirmed classroom photo from the Education folder. The public metrics line shows only its date, the impact-map heading omits the summary boxes and explanatory subtitle, and the three About focus-area summaries no longer repeat program-data source notes.

A full live-route crawl also aligned the map's public display labels, corrected About link and image attributes, removed visible business-photo placeholders, and reconciled the public photo credits with the classroom image now in use.

## Android offline report revisions

Signed-in Android staff can download their own pending reports by ID before going offline. Edits to visit details, notes, and metrics are queued in SQLite and sync against the downloaded revision. Stale edits reach the existing admin conflict queue, and retrying a saved edit reuses its receipt. Preview and device acceptance are tracked under S11.

## Illustrative impact-map photos — December 3, 2026

The public impact map can now demonstrate the intended photo-rich experience before every report has its own publishable image. Missing report photos use program-matched, client-provided images already marked publishable in the central photo registry. Each fallback is visibly labeled **Illustrative** and says it is not tied to the selected report; approved report photos still take priority and verified map data is unchanged.

## Field report review layout and photo upload

Field report review uses the CRM card layout with readable notes, grouped facts, and separate review controls. Received photos appear inline with a full-size option. Reports with incomplete transfers show the received count and how to retry sync. Photo attachments can be added in Edit report without losing unsaved notes. Local browser and PostgreSQL checks verified these flows and rejection of stale attachment requests.

## Accountability page — December 3, 2026

The public Accountability page uses the approved SR&C Company Profile supplied in the shared Google Drive. It publishes a local copy of the three-page profile without assigning it an unsupported publication date, summarizes only its stated accounting and expenditure-approval practices, identifies its registration reference and committee decision process, and explicitly lists the annual report, audited figures, spending totals, constitution, bylaws, and separate governance records that were not provided. The page and footer link no longer depend on Drive permissions.

## Shared product color and UI theme — December 3, 2026

Admin, Website Content, the Field Notes download page, and the Expo Android app now follow the public website's cream/navy/green/gold system. Shared soft navy, green, and gold tokens replace the older gray-green, bright blue, and purple surfaces; Admin cards, navigation, role controls, editor states, warnings, and notifications use the common brand palette. Field Notes uses the public typography, card, button, border, and focus treatment, while the Android app adds serif display headings, navy primary actions and launcher background, green status states, gold step accents, cream/white cards, and the matching cream splash background.

Local verification passed `npm run docs:check`, all 136 runnable web/server tests (12 database integration tests skipped by their documented environment gates), `npm run build`, Expo lint, TypeScript `--noEmit`, and an Expo web export. Browser review at desktop width confirmed the Admin overview and Field Notes download page render with the shared theme. Production deploy and a new Android APK/EAS release remain release verification steps after merge.

The Android adaptive icon now uses the navy color directly. Expo had been using the old light-blue image as the background because the image took precedence over the color. The GitHub prerelease is gated on verifying the rebuilt APK on a phone.

Windows verification passed all 154 tests with disposable PostgreSQL databases, including the revision-aware Android edit test. A separate local rehearsal sent ten synthetic reports with photos, replayed each upload, and confirmed exactly ten reports and ten attachments were visible to staff.

## Professional impact map — December 3, 2026

The public impact map now frames approved towns automatically and shows branded report-count markers, program-area filters, location/report totals, project and pillar context, dated activity cards and an accessible town list. The public API remains limited to approved field reports at community-level coordinates. A same-origin image route serves a selected field-report photo only while all publication and guardian-consent checks pass; production currently has no photo that meets that full rule, so no substitute image is presented as report evidence.

## S11 offline edit conflicts — December 3, 2026

Added `db/migrations/037_mobile_report_conflicts.sql` (applied to `intex-postgres-r12` via SSM command `5291f105-7557-42ad-ac80-293107938fd3` with `intex_app` grants), conflict capture in `POST /api/field/reports`, admin conflict listing/resolution endpoints in `server/routes/field-review.js`, the side-by-side **Offline edit conflicts** UI in `client/features/admin/FieldReports.jsx`, and `409` conflict status handling in `field-app-expo/src/app/index.tsx`. Route tests (`node --test server/routes/mobile-reports.test.js`), `npm run docs:check`, and `npm run build` pass.

## Public cookie notice — December 3, 2026

Public pages now explain that secure cookies are used only for staff sign-in and that the public site has no advertising or analytics cookies. The accessible notice links to the existing privacy policy and remembers dismissal in browser-local storage without adding a tracking or consent cookie.

## CRM inquiry workspace and filtering

Added inquiry-type filters in the follow-up queue, a Filters control in the directory, readable inquiry text, phone numbers on contact records, and a bottom-left response action. Relationship and staff assignment controls sit below inquiry facts. Removed the CRM AI and newsletter drafting panels. Fictional contacts and reserved phone numbers are confined to rehearsal fixtures. Migration 036 enables separate Partner and Donor choices and is independent of the rest of the CRM release.

## New SR&C Brand Logos Across Public, Admin & Field — December 3, 2026

Added `/assets/brand/logo-color.png` and `/assets/brand/logo-white.png` and wired `/assets/brand/logo-color.png` across the public header (`PublicLayout.jsx`, `website-fields.js`), admin header (`client/App.jsx`), and field download page (`client/field/index.html`, `service-worker.js`). Unit tests (`133 pass, 0 fail, 12 skipped`) and `vite build` pass.

## SR&C display name correction — December 3, 2026

The shared organization short name and remaining hardcoded web, field download, and Android preview labels now use `SR&C`. The published page-copy normalization is an operational release step after the new build reaches production.

## Team Fix List and Final Visual-Friction Pass — December 3, 2026

> **Before launch:** **Replace sample posts with real updates before launch.** (Admins can remove all four seeded sample updates in one click from `/admin#updates` → **Remove all sample posts**.)

Implemented the full team fix list (`H1–H4`, `A1–A9`, `B1`, `U1`, `C1–C4`, `N1`), Section 8 visual-friction pass, client Home & update photos, unified green closing CTA boxes, spacing/link cleanup, and About pillar polish on `feature/team-fix-list-and-friction-pass` (merged cleanly with `origin/main` `dbcc35c`). Full per-item evidence and SR and C confirmation items are recorded in [docs/PROGRESS_SUMMARY.md](docs/PROGRESS_SUMMARY.md). Additive migration `db/migrations/034_admin_management_and_updates.sql` is ready for release application (routes fall back cleanly before migration install).

## Website editor draft review and photo uploads — December 3, 2026

The Website Content preview has a right-click formatting menu, replacement image controls, and named drafts with independent previews, change comparisons, and selection-based approval. The four fictional drafts are in a separate loopback preview. Shared use requires migration 035 and a signed-in hosted verification.

Page draft comparisons now expand in place. The local review queue contains two drafts each for About, Businesses, and University Projects. A disposable PostgreSQL test verified private drafts, administrator-only publication, and rubric validation.

The admin preview uses buttons for navigation and actions. Make a post covers all three post types. Edit posts manages saved work, and Review post drafts supports individual previews and selected approval or discard. Local browser and PostgreSQL checks covered the updated flow.

## Staff Workspace UX Round 2: Profile Popover Overflow, Super Admin Role Picker & Red Removal Banner — December 3, 2026

Unclipped the `.admin-profile-popover` dropdown in `admin.css`, added Super Admin invitation/promotion/demotion support guarded by `actorIsSuperAdmin` in `server/lib/staff-invites.js` and `server/routes/staff-invites.js`, replaced the native `<select>` in `StaffInvites.jsx` with a color-coded `RoleSelector` (green Staff, blue Admin, purple Super Admin), and styled the removal toast banner in red (`.staff-toast--danger`). Unit/route tests (`126 pass, 0 fail, 12 skipped`) and `vite build` pass.

## Field Notes browser landing — December 3, 2026

The `/field/` page now shows Android download and installation content for every visitor. It no longer mounts a browser field-report form or changes with staff session state. Its Admin workspace button links to `/admin`. The old browser service worker unregisters on a visit to the new page; browser-saved drafts remain on the device but are not accessible from this landing page. Android app reporting is unchanged.

## Staff Workspace UX Polish, Profile Menu & Removal Undo — December 3, 2026

Updated the Admin header (`StaffSignIn.jsx`) to show a clickable initials + privilege profile pill with Sign out inside its menu, moved team invitations into a **+ Invite member** modal (`StaffInvites.jsx`), removed redundant helper text, enlarged the **Current team** heading, and added a 3-second top-of-screen green banner with **Click here to undo** (`POST /api/admin/staff/:id/restore`). Tests and `vite build` pass.

## Field report titles — December 3, 2026

Field Reports uses project titles in the queue and Past reports. Sorting by project title follows the displayed title for linked and staff-entered reports. Existing submissions use their stored project names.

## Field Notes return link — December 3, 2026

The `/field/` header now keeps an Admin workspace link visible after sign-in. It leads back to `/admin`, completing navigation in both directions. Verify it on the deployed HTTPS page after the PR check and deployment pass.

## One-click Field Reports review — December 3, 2026

Approving or denying a report opens Past reports after the decision is saved. The PostgreSQL rehearsal covered automatic matching, private approval of unmatched submissions, denial without a reason, and status on phone retries. This change uses the existing schema.

## Staff header Field app link — December 3, 2026

The signed-out `/admin` welcome header offers one Download the field app link to `/field/` rather than starting an APK download. The approved Android preview APK is available there; the installation steps start collapsed and expand on request. The Staff admin and Field app tabs appear only after sign-in. The public-site link stays in the signed-out welcome content rather than the header. Verify the route on the deployed HTTPS page after the PR check and deployment pass.

## Staff welcome screen — December 3, 2026

The signed-out `/admin` screen now introduces Solomon Rise & Care Association and its work in the Solomon Islands, then offers email sign-in, guidance to ask an admin or super admin for an invitation, and a link to the public website. The signed-in workspace is unchanged. The page does not send access requests to the public contact form or a personal test inbox.

## Staff Accounts Table, Role Filter, Privileges View & Super Admin — December 3, 2026

Redesigned `StaffInvites.jsx` ("Current team") into a structured table with `All` / `Admins` (blue) / `Staff` (green) filter toggles, color-coded circle role pills, a collapsed-by-default **Show all privileges** toggle, and a single **Edit** modal per row (`PATCH /api/admin/staff/:id` for editing name, email, role, or removing access). Added `db/migrations/031_staff_super_admin.sql` and Super Admin protection in `staff-identity.js`, `staff-invites.js`, and `routes/staff-invites.js`. Unit/route tests and `vite build` pass.
## Approved field and staff workflow adjustments — December 3, 2026

The Field Reports queue displays the submitted consent and photo availability separately. Local PostgreSQL verification approved a report with photos still on the phone, denied a report with a stored reason, and confirmed idempotent phone replays and separate story publication consent. The CRM uses one Edit contact action and one History disclosure, and staff accounts display Admin or Staff. The Android staff preview is available as a [GitHub prerelease asset](https://github.com/BYUISJC-team-308/INTEX/releases/tag/field-notes-android-preview). The asset hash matches the EAS build previously installed on Jacob’s Android phone. The download link uses the shared Field Notes page from [PR #133](https://github.com/BYUISJC-team-308/INTEX/pull/133).

## Staff Role Toggle & Re-Invite Support — December 3, 2026

Added `PATCH /api/admin/staff/:id/role` (`createStaffRoleUpdater`) and **Make admin** / **Set as staff** buttons in `StaffInvites.jsx` (`Admin -> Staff accounts`), plus re-invite support in `createStaffInviter` when a previously removed `staff_user` row has `auth_subject IS NULL`. Unit and route tests pass.

## Live Stories activation and CRM migration 030 — December 3, 2026

Lot verified `intex-r12-production` was Ready/Green at main version `8bdad05`, with staff authentication enabled, migration 021 present, and an empty `website_story` table. He applied `db/migrations/030_crm_secondary_email.sql` to `intex-postgres-r12` through SSM command `1c1f4375-3f3a-4c67-9d30-3bbf223cb363`; the resulting `supporter.secondary_email` column is `varchar(254)`. In the live CRM, a synthetic secondary email saved on test supporter 4, appeared after reload, and was cleared; the database confirmed it is null again.

Lot set `INTEX_ENABLE_WEBSITE_STORIES=true` on the same Beanstalk environment. It returned Ready/Green at the same version, `/api/db-health` returned 200, the public Stories feed returned `available: true`, and anonymous admin Stories access returned 401. The existing editor account `lotholmstead@gmail.com` saved a synthetic test draft; it survived reload and was absent from the public feed. Lot then signed in as Admin, reviewed the saved draft attributed to Lot test staff, published it, and observed it in both the public feed and homepage. With Lot's explicit confirmation, the Admin removed test post `9ba54305-8959-4e69-8d2e-2a27dd74a60f`; the public feed returned an empty list and the homepage no longer showed it. This verifies the browser workflow and role-specific controls; no separate live editor API publish-denial request was made.

## Public and staff navigation — December 3, 2026

The staff shell keeps its brand link in the workspace and omits the public-website link. The staff sign-in identifies its audience without a public-site exit. Signed-in staff see a compact account control and Android APK install guidance on Overview. The Field app link was later restored in the header and points to `/field/`; see the newer entry above.


## Field Notes requirements and form parity — December 3, 2026


The official [Fall 2026 project brief](https://intex.schuetzler.net/projects/intex-f26) calls for an installable offline web app, reconnect sync, resumable photo transfer, explicit conflict resolution, and a ten-report airplane-mode test with photos. The hosted `/field` route was a placeholder when checked. It was separate from the locally tested PWA described by [M18](https://trello.com/c/7Sj10yHk). The Android source already had SQLite and authenticated report sync. Its review path required project, location and pillar matching, and rejected business hours until that metric was enabled for business reports.

Local Chromium and disposable PostgreSQL verified ten offline reports with ten compressed photo files retained across reload, ten unique report receipts in staff review after reconnect, successful ID replay deduplication, and unchanged public totals. At a 360 px viewport with 400 ms simulated latency and 50 kB/s throughput, the signed-in form appeared in 2.3 seconds and the complete cached shell was 37,237 bytes. The fixture used a local verified session and fictional data. It measured receipt of report details only.

This branch adds the web form, shared validation and the browser route into the Field Notes review inbox. App updates, production field and admin sign-in, migration 032 on the hosted database, real low-cost Android performance, upload/resume and the report conflict workflow need their own verification. [M21](https://trello.com/c/JbrE8ziu) remains in Sprint Backlog on Trello, while the [December 3 scope decision](docs/C11_IMPROVEMENTS_AND_PRODUCT_GOAL_DRAFT.md) defers resumable transfer. [M23](https://trello.com/c/1Yap4hA5) still requires the complete device-to-admin photo test. [S11](https://trello.com/c/6oTF5yMP) tracks the staff conflict-selection workflow.

## Admin-Only Staff Access Removal — December 3, 2026

Added `DELETE /api/admin/staff/:id` (`createStaffRemover`) and the **Remove access** button in `StaffInvites.jsx` (`Admin -> Staff accounts`). Removing a member revokes all active PostgreSQL `staff_session` records, clears `auth_subject` and `access_role` while preserving historical `staff_user_id` attribution, logs a `staff.remove` audit event, blocks self-removal and last-admin removal, and calls Cognito `AdminDisableUser` + `AdminUserGlobalSignOut`. Unit and route tests pass.

## M14 CRM note drafts and profiles — December 3, 2026

The CRM adds edit and discard for pending note drafts, uses the loaded profile revision for contact edits, and formats and validates staff-entered phone numbers. Optional secondary email becomes available after migration 030. Apply and verify it with the authorized release owner before hosted secondary-email acceptance. Local tests cover draft roles, stale versions, profile updates, secondary email and donor inquiry intake.

## Admin release integration — December 3, 2026

This branch integrates the Overview, Website Content, CRM, Stories, and Field Reports fixes previously staged in PRs #115–#119. It adds explicit Overview loading and failure states, consistent staff timestamps, keyboard access to the scrollable CRM table, and request feedback for donor update drafts. The runbook now reflects the publishing and restore flow, CRM search and related contacts, and past report filters. Shared page history requires migration 029. Hosted story storage still depends on the existing runtime configuration. Independent staff acceptance is tracked separately under M28.

## Priority 5 Field Reports — December 3, 2026

On `fix/field-reports-priority-five`, rejection asks for confirmation, Past reports can show approved or rejected records separately, and report details show submission time alongside the visit date. Headline results require the same story consent as the map and pillar activity. A disposable PostgreSQL rehearsal verified creation, edits, an attached image, separate consent records, approval, rejection, bulk approval, removal, public projections and a private report-linked story draft. Hosted read-only checks found one pending staff report, two unmatched Android submissions and three approved reports. Hosted write acceptance remains pending. Bryce owns M22 and Lot reviews it.

## Priority 4 Stories and Photo Management — December 3, 2026

On `fix/stories-priority-four`, the editor reports disabled shared storage and the public feed clears stale results on a failed refresh. The local PostgreSQL browser rehearsal verified a staff draft, an admin's private preview, independently recorded story and photo permission, the child guardian gate, publication to Home and About, a four-card homepage limit, and photo and story withdrawal. Both withdrawn direct story links showed unavailable and the old photo URL returned 404. The hosted feed still returns `available: false` and the admin API reports `story_storage_not_configured`; the R12 install notes record migration 021. Lot reviews and coordinates any authorized runtime activation and hosted acceptance.

## Priority 3 CRM and Contacts — December 3, 2026

On `fix/crm-priority-three`, contact search and related contacts are available in the CRM. The local PostgreSQL browser rehearsal submitted two fictional inquiries to one contact, logged one response, verified notes, assignment, five statuses, manual creation and editing, and archived and restored the contact with its inquiries intact. Filtered CSV contained one test row and one export audit event. Hosted read-only checks verified directory and queue navigation, an existing test inquiry, filters and signed-out denial. The browser blocked external mail-app handoff, so the workflow checks verified link destinations and manual logging. Bryce owns this slice and Lot reviews it.

## M15 and M16 page editor — December 3, 2026

On `fix/website-content-priority-two`, the editor adds a shared About image picker, business profile copy, a University Projects section on About, a publication confirmation, and shared page history and restore. A disposable PostgreSQL rehearsal verified private drafts across sign-in and reload, signed-out publication, historical preview, rollback, and the stale-save error. Hosted checks used transient edits in the preview and discarded them. Hosted publishing and shared history still need release acceptance. Lot reviews the PR and coordinates migration 029.

## R11 and M14 dashboard — December 3, 2026

On `fix/admin-priority-one`, Overview shows the database-backed unanswered inquiry total. The signed-in workspace shows an availability message when shared field review fails. In the local PostgreSQL browser rehearsal, one approval changed the report counts from 1 pending and 0 approved to 0 pending and 1 approved. The Contact form raised the inquiry count from 3 to 4. The hosted reports metric returned 401 while signed out, and the hosted map loaded OpenStreetMap tiles. Hosted signed-in acceptance requires an enrolled staff session. Bryce owns the R11 evidence and Lot reviews it.

## Final public site audit (requirements, image truth & copy polish) — December 3, 2026

Completed the final pre-presentation audit on `feature/final-public-audit` (from `main` `ede65f9`, verified live on `https://intex.3-08.is404.net` with HTTP→HTTPS redirect and active security headers):
- **Requirements gaps filled:** Added hidden-until-populated `/accountability` (`AccountabilityPage.jsx`, editable summary + 3 document slots in Admin), added editable 3-path `"Ways to connect"` (`Get involved`: `?type=donor`, `/university-projects`/`?type=university`, `?type=business`) on `/contact` with zero donation asks, and added editable hidden-when-empty Board/Leadership, Legal Registration, and Confirmed Partners fields on `/about`.
- **Image truth & consent hygiene:** Audited every public image visually and by binary/git provenance (zero AI-generated location photos); removed `founders.webp` and `education.webp` (containing identifiable children) from `APPROVED_BANNER_OPTIONS` and flagged them in `docs/IMAGE_CREDITS.md`; added verified adult SR&C slide photos (`wash-tank-884.webp`, `block-crew-884.webp`) to the approved banner library; fixed a 12px right-edge `vw` seam on capped banners.
- **Copy polish:** Fixed hero headline and `<title>` to parallel, accurate `"School fees, clean water, and first jobs for families in the Solomon Islands."`, fixed `"schools"` → `"school fees"`, tightened About education bullets, and kept the locked Home intro and mission statement byte-for-byte unchanged.

## User-testing feedback fixes, humanized copy & admin editability — December 3, 2026

Completed Parts A, B, and C on `feature/feedback-fixes-and-editability` (from `main` `5b5170f`):
- **Part A (verified & fixed):** Removed all bracketed `[ALL_CAPS]` placeholders and `"coming soon"` strings publicly (with regression tests); added plain-English `/privacy` policy (draft for SR&C & instructor review, not legal advice) and fixed Contact's active vs unavailable intro; removed `/admin` & `/field` links from public footer and `robots.txt` (documented in `docs/RUNBOOK.md`) with `X-Robots-Tag: noindex, nofollow` + `<meta name="robots">`; added Express security headers (`server/lib/security-headers.js`) with `trust proxy` and `security-headers.test.js`; updated `ImpactMap` and `HomePage` so empty sections hide cleanly (with editable city-level Honiara base pin and honestly labeled SR&C program baseline totals when field reports are absent); fixed `useHeroVideo.js` to select one single format (`.webm` or `.mp4`). Confirmed Cognito Email-OTP MFA, PostgreSQL sign-in rate limiting, and `HttpOnly; Secure; SameSite=Strict` cookies are already active on `/admin` login.
- **Part B (humanized wording):** Replaced abstract headlines (`"Opportunity, with dignity."` → `"School, clean water, and a first job for families in the Solomon Islands."`) and wired per-page `<title>` and `<meta name="description">` to the content system while keeping the locked Home intro and mission statement verbatim.
- **Part C (admin Website Content editability):** Expanded `server/lib/website-fields.js`, `WebsiteContent.jsx`, and `ContentPreview.jsx` with per-page SEO metadata, approved banner image library selectors (avoiding ephemeral Elastic Beanstalk disk uploads; S3 upload follow-up documented in `docs/RUNBOOK.md`), focal point & scrim selectors, `/privacy` & `/credits` tabs, Honiara map base pin, program baseline totals, and optional empty-hides-element fields — all persisted through the existing PostgreSQL draft/publish/role/audit workflow with zero schema changes.

## Public site redundancy purge, Home trim, UI cleanup & PageBanner — December 3, 2026

Completed the polish-and-edit pass on `feature/page-backdrops-and-cleanup` branched from `main` (`507a780`):
- **Redundancy purge & Home trim:** Removed Home's duplicated mission blockquote, verbose white pillar cards, `"What we learned"` box, `"Plainly stated"` box, and teaser paragraphs (trimming Home from 571 to ~220 visible words with the locked intro intact); removed About's duplicated 3-business accordion and legacy `UniversityProjects.jsx` widget; removed the redundant `"Contact"` link from the top nav bar in favor of the `"Get in contact"` button.
- **UI cleanup & shared PageBanner:** Standardized section spacing and cream base background, removed dead `.src-model-card`/`.src-who-strip` CSS, added a two-column overview on University Projects, and added `PageBanner` across Businesses (SR&C `cafe-team-meeting` WebP/JPEG capped at native width), University Projects (inline SVG Solomon Islands archipelago line-art map + 5-star motif), and Contact/Credits (intentional navy hibiscus-and-star watermark fallback). Left About's title card photo untouched and kept Home's `useHeroVideo` hook + `/assets/about/islands.webp` poster intact.
- **Credits & safety:** Added `docs/IMAGE_CREDITS.md`, `client/features/public/imageCredits.js`, and `/credits` linked from the footer; excluded `children-community.jpg` (no guardian consent). Only one admin-side test line changed (`client/features/admin/publicContent.test.js` line 46, flagged for Bryce); zero server/DB files modified.

## C9 30-Inquiry Bedrock Evaluation — December 2, 2026

Ran [scripts/run-c9-eval.js](scripts/run-c9-eval.js) against all 30 synthetic, PII-free cases in `docs/ai-evaluation/cases.json` (`sha256: 0cac29cb4f6dc29c5577e72ce3809ca381c78b9783de0b0fd2faa8d56250b612`) using `mistral.ministral-3-8b-instruct` in `us-west-2` (saved in `docs/ai-evaluation/c9-bedrock-report.json`):
- **Coverage:** 30/30 (`100%`) across all 5 fields
- **Accuracy:** `spam` **100%** (2 TP, 28 TN, 0 FP, 0 FN), `pillars` **93.3%** (28/30), `type` **80.0%** (24/30), `ownerQueue` **80.0%** (24/30), `valueHint` **56.7%** (17/30).
- **Limitations:** Synthetic balanced dataset (only 2 spam cases); `valueHint` (`interest` vs `unknown` vs `not-applicable`) has lower agreement without few-shot examples, reinforcing why C4 suggestions remain staff-overridable and never auto-assign or auto-send.
- **Matched revised-fixture comparison:** After a consistency review removed unnatural “fictional” wording and clarified three value labels, Mistral 8B and Nova Lite each classified the same 30 cases under a shared prompt with no provider errors. Mistral scored type 25/30, pillars 26/30, value hint 21/30, spam 30/30, queue 24/30; Nova Lite scored 24/30, 24/30, 23/30, 30/30, 22/30 respectively. The [report, predictions, metadata and scores](https://docs.google.com/document/d/1Aftt45jn_z6Vkbd-KRYBIBO-HzFaWLn4/edit?usp=drivesdk&ouid=104669076618536681020&rtpof=true&sd=true) are in the shared Drive folder. These results are not directly comparable with the original-fixture Mistral percentages. Lot approved the revised expected labels and the report was attached to the Trello card on December 3; C9 moved to Done. Production quality is unproven.

## AI Assistance Suite (S13, C4, C5, C6, C7, C8) — December 2, 2026

Built the full-stack opt-in AI assistance suite (`INTEX_ENABLE_AI_ASSISTANCE`, default off):
- **Migration `028_ai_assistance.sql`:** Added `ai_use_consent` columns to `inquiry` plus `ai_triage_proposal`, `ai_draft`, and `ai_approval` tables.
- **Backend (`server/lib/ai-provider.js`, `server/lib/ai-store.js`, `server/routes/ai.js`):** Added Amazon Bedrock Runtime adapter with timeout/429/503 outage handling (`C8`), S13 inquiry/newsletter sanitizers, C4 triage proposal + override logging, C6 editable reply drafts, C5 approved-only donor update drafts with source links, and C7 `authorizeAiRelease` send/publish gates.
- **Admin UI (`client/features/admin/CrmAiPanel.jsx`, `client/features/admin/AiNewsletterPanel.jsx`):** Added inquiry triage/reply review controls in CRM and admin-only donor update drafting/approval.
- **Verification:** Unit/route tests (`server/lib/ai-provider.test.js`, `server/routes/ai.test.js`) and `vite build` pass; production `INTEX_ENABLE_AI_ASSISTANCE` is enabled with `mistral.ministral-3-8b-instruct` (`028_ai_assistance.sql` applied), and C5 reads approved `field_entry` sources.

## C10 SES domain email & DNS authentication verified — December 2, 2026

Configured custom `MAIL FROM` (`mail.intex.lotholmstead.com`) on SES identity `intex.lotholmstead.com` (`us-west-2`, production access enabled) and added `MX`, `TXT` SPF (`v=spf1 include:amazonses.com ~all`), and `TXT` DMARC (`_dmarc.intex.lotholmstead.com`) records in Cloudflare. Verified `1.1.1.1` DNS resolution, SES `VerificationStatus: SUCCESS`, `DkimStatus: SUCCESS`, and `MailFromDomainStatus: SUCCESS`, and sent a live test email from `noreply@intex.lotholmstead.com` to `lotstarr@gmail.com` (`MessageId: 010101a23a605bed-b05adbe6-4012-4e47-990c-5ae67471e482-000000`). Note: `intex.lotholmstead.com` is Lot's temporary demo domain; SRCA still owns no domain.

## M27 runbook aligned with live production — December 2, 2026

Updated [the operator runbook](docs/RUNBOOK.md) to reflect live `M11` Cognito Email-OTP login (`401` when signed out), live `M6`/`S12` public metrics and map, `M25` `staff_audit_event` (`022`), verified `S15` restore/cleanup, R12 ALB troubleshooting, and remaining limitations (`/api/field/*` `503`, `C10`/`S7` email domain, and SRCA budget/domain). Ready for Bryce's admin review and unfamiliar-teammate walkthrough to close out M27.

## S7 inquiry notification integration — December 2, 2026

S7 is Lot's live In progress card with Bryce as reviewer. This branch wires transactional acknowledgment enqueueing into saved Contact inquiries and staff-alert enqueueing into existing or later owner assignments. It adds an opt-in SES v2 sender, a polling worker, backoff, and migration `027` for next-attempt time and provider message IDs. A disposable PostgreSQL 16 end-to-end test passed: retrying an inquiry created one inquiry and one acknowledgment; assigning its owner created one staff alert; separately failed staff and submitter sends retained the inquiry and succeeded on retry. Unit tests also passed. No real email has been sent by this branch and the production flag remains off. Lot approved `intex.lotholmstead.com` as the sender domain. Public DNS currently exposes its three Easy DKIM CNAMEs, but no subdomain SPF or DMARC TXT; SES verification, instance-role permission, production migrations `023`/`027`, and controlled-recipient delivery still need AWS/DNS checks. AWS Core currently requires reauthentication. Keep S7 In progress until those checks and Bryce's review pass.

## Fictional Android approval evidence — December 2, 2026

Keep reports approved with the exact summary `Fictional test report` in staff history and exclude
them from public map and impact data. This covers the existing live Android rehearsal entry
and requires only an application deployment.

## Android report approval — December 2, 2026

Admins can match eligible Android submissions to existing field records and approve or reject
them through the Field Reports review queue. The Android report ID stays visible after matching
and in Past reports. A disposable PostgreSQL test covers concurrent matching, decisions and
Android retries. Migration 026 is installed on production; deployment follows merge.

## M6 & S12 live representative reports & public site — December 2, 2026

Seeded 3 representative `project_or_business` rows (`Education Support (Representative)`, `Clean Water & Housing Repair (Representative)`, `Small Business Training (Representative)`) in `intex-postgres-r12` and submitted 3 representative field reports through the authenticated `/admin` workflow on `https://intex.3-08.is404.net/admin` (Cognito Email-OTP). Approved the Honiara (4 hours, 24 people served) and Gizo (6 hours, 35 people served) visits while leaving the Auki visit (3 hours, 15 people served) as `Pending`. Verified live on `https://intex.3-08.is404.net/` that `/api/public/overview` reports `status: "published"`, `asOf: "2026-12-02"`, `2` verified field visits, `59` people served, and `10 hours` logged, and `/api/public/map` shows only `Gizo, Western Province` and `Honiara` (with Auki excluded). Moved **M6** and **S12** to `Done` on Trello (`16` cards in `Done`) after Matthew and Bryce reviewed.

## M25 live audit verification and CRM coverage — December 2, 2026

Read-only Oregon PostgreSQL inspection confirmed migration `022`'s generated audit columns and found two earlier `staff.invite` events. A fictional production CRM contact (`supporter_id=4`) was created and edited, and an admin CSV export was requested. PostgreSQL readback found `crm.contact_create`, `crm.contact_update`, and `crm.export` events and the edited contact row. Signed-out GET contacts, POST export, and forged-role PATCH contact returned 401. The older CRM assignment/status, note, draft, additional-contact, and response mutations still lacked audit records on `main`; this branch adds transaction-bound audit writes and a rollback/role test. M25 stays In progress pending deployment verification of those routes, live expired-session and role checks, and Bryce's threat-model review.

## Android submissions in admin field review — December 2, 2026

Prepared an admin inbox for pending Android submissions under Reports awaiting review (M20/M22).
The inbox shows the original mobile ID, project, community, visit date, notes and submitted
measurements. It opens when mobile sync and staff field review are both configured. The web form
uses the Android visit-details sequence while preserving existing project, location and metric
validation. A disposable PostgreSQL rehearsal verified submit/retry, staff-only read and the
combined pending count. Next: run one fictional Android visit with Jacob and agree project/location mapping
with Jacob and Lot before moving mobile entries into the approval workflow.

## CRM inquiry replies and contact directory — December 2, 2026

The directory shows one row per contact and separates relationship status from follow-up status.
Filters open on demand. The contact view opens one inquiry with its message, reply link and response
logging controls. Contact edits, inquiry metadata, notes and other inquiries open separately.
In the local staff rehearsal, a repeat submission matched the existing contact, appeared in the
follow-up queue, and left it after a simulated email response. Answered persisted on reload while
the contact stayed New. No mail delivery was exercised.

## Home hero looping video backdrop — December 2, 2026

Added progressive looping video backdrop support to the Home hero on `feature/home-hero-video` (`client/features/public/HomePage.jsx`, `useHeroVideo.js`, `useHeroVideo.test.js`, `hero-video.css`, `config.js`, and `client/public/media/README.md`) and merged in `feature/businesses-and-university-board` so both features live together on top of `main`. No video binaries are committed; teammates drop compressed `hero.webm`, `hero.mp4`, `hero-sm.mp4`, `hero-poster.webp`, and `hero-poster.jpg` into `client/public/media/` (or swap `HERO_VIDEO` in `config.js` to S3/CloudFront URLs).

## Our Businesses and University Project Board — December 2, 2026

Added public pages and full-stack foundation for **Our Businesses** (`/businesses`, `/businesses/:slug`) and the **University Project Board** (`/university-projects`, `/university-projects/:slug`, `/university-projects/apply`), plus two plain-text Home teasers, 5-item primary navigation, updated `sitemap.xml`, and Website Content catalog entries.

- **Built & tested:** 3NF migrations (`024_businesses.sql`, `025_university_board_extended.sql`), seed script (`db/seeds/001_businesses_and_university_samples.sql`), schema doc ([docs/BUSINESSES_AND_UNIVERSITY_SCHEMA.md](docs/BUSINESSES_AND_UNIVERSITY_SCHEMA.md)), public Businesses API (`server/routes/businesses.js`), extended University Board public/staff APIs (`server/routes/university.js`, `server/lib/university-application.js`) with rate limiting (`429`), retry-key idempotency, timing/honeypot checks, sample exclusion in production, S7 notification hook, and additive extended-detail/status controls in `client/features/admin/UniversityBoard.jsx`.
- **Schema-only / pending rollout:** Applying migrations `024`–`025` to R12 RDS alongside the R8 base schema, enabling production `university` intake with shared PostgreSQL rate limiting, and connecting per-business markers to `ImpactMap` (currently town-grouped via `/api/public/map`). Bryce's existing `UniversityBoard.jsx` rubric scoring and `UniversityMilestones.jsx` milestone/funding tracking remain intact; normalized per-reviewer `university_application_score` UI is schema-ready for future multi-reviewer scoring.
- **Client confirmation still needed:** Real SR&C-approved university problems (replacing the 3 flagged sample projects before launch), `[FUNDING_RANGE]`, `[APPLICATION_DEADLINE]`, per-project SR&C support/milestones, `[APPLICATION_RESPONSE_TIME]`, and confirmed business start dates, headcounts, locations, and consented workplace photos.

## Team merge instructions — December 2, 2026

Simplified `AGENTS.md` and the linked PR/startup/deployment guidance. Teammates with repository write access may merge their own ready PRs or enable auto-merge after the required `check` job passes, regardless of changed file type. The prior separate Lot approval and manual-merge rule is retired; AWS account access is still separate. This instruction change does not alter GitHub branch protection.

## Admin-approved staff invitation activation — December 2, 2026

[PR #89](https://github.com/BYUISJC-team-308/INTEX/pull/89) merged as `12b565c`; its main checks and Beanstalk deployment passed. With Lot's approval, `intex-eb-instance-role` received inline policy `intex-staff-invites` permitting only Cognito `AdminCreateUser` and `AdminAddUserToGroup` on pool `us-west-2_R3bK8iICf`. IAM simulation allowed those actions and denied `AdminDeleteUser`. `intex-r12-production` is `Ready`/`Green` with `INTEX_ENABLE_STAFF_INVITES=true`. Live `/admin`, `/api/health`, and `/api/db-health` returned 200, while unsigned `/api/admin/staff` returned 401. [PR #91](https://github.com/BYUISJC-team-308/INTEX/pull/91) fixed the invitation form's loading state and deployed successfully.

The first authenticated staff invitation to `lotholmstead@gmail.com` succeeded and its email arrived. The account entered the field group and completed its password change, but the first two callbacks failed because Cognito had not activated `EMAIL_OTP`. After an operator enabled it for this account, a fresh password-plus-email-code sign-in reached the staff workspace. The Staff accounts menu was absent and a direct signed-in list request returned `forbidden`; the field app also opened. With Lot's approval, `AdminSetUserMFAPreference` was added to the same pool-scoped role policy for automatic email MFA activation on future invitations. IAM simulation allowed the three intended actions and denied `AdminDeleteUser`. [PR #93](https://github.com/BYUISJC-team-308/INTEX/pull/93) passed its main run and deployed commit `d5107e8` to `intex-r12-production` (`Ready`/`Green`); `/admin`, `/api/health`, and `/api/db-health` returned 200, and anonymous staff listing returned 401. A second new-user test to `holmsteadlot@gmail.com` then succeeded: Cognito showed preferred `EMAIL_OTP` and `field-staff` membership without repair, Lot reached the staff workspace and field app, and direct signed-in staff listing returned `forbidden`. See [staff invitations](docs/STAFF_INVITATIONS.md).

## R12 deployment collision fix — December 2, 2026

The #71 release passed after a retry, while #84's release hit `InvalidParameterValue: Must be Ready` because Beanstalk was still updating. [PR #85](https://github.com/BYUISJC-team-308/INTEX/pull/85) merged with Lot's separate workflow approval at `92191e8`; it serializes deploy jobs, waits for Beanstalk `Ready`, and skips commits superseded on `main`. Its [main check and deployment](https://github.com/BYUISJC-team-308/INTEX/actions/runs/46993259594) both passed, including the exact-version assertion and HTTPS health/database-health checks. The live public page-content endpoint returned `200` with empty published overrides, while an anonymous admin page-content request returned `401`. This shows the protected editor route is mounted; a signed-in admin draft, publication, and signed-out readback have not yet been verified. No AWS permissions or environment settings were changed by PR #85.

## M11 sign-out release and R12 deployment recovery — December 2, 2026

PR #82 merged as `7a15b7f`. Its initial [deploy run](https://github.com/BYUISJC-team-308/INTEX/actions/runs/46990103998) failed because Beanstalk was already `Updating`. The uploaded version was deployed manually and live `GET /api/auth/logout` redirected through Cognito to `/admin`; both health endpoints returned 200 and signed-out CRM access returned 401. A trial of one-instance `Rolling` deployments exposed missing load-balancer read permissions on the GitHub deploy role, so the policy was restored to `AllAtOnce`. The latest `main` bundle `66afa47` was redeployed to both instances; Beanstalk returned `Ready`/`Green`. After a full refresh, Lot reported that Sign Out returned to `/admin`, the next Sign In required a new password and email MFA step, and the code returned him to the CRM. Do not call rolling deployment active or grant IAM permissions without a separate review.

## About title card editor — December 2, 2026

The About title card uses the same content fields in the public page and the editor preview. Chromium verified the fields, background photo replacement and reset, and draft persistence. The disposable PostgreSQL test verified draft privacy and authorized publication of the new text and link fields.

## C4/C6 AI inquiry proposal preparation — December 2, 2026

Added bounded, private proposal constructors and synthetic tests in `server/lib/ai-inquiry-proposals.js`; no provider, route, storage, send, publication or automatic owner assignment was added. S13's strict category-only input cannot support real content-based triage or personalized replies. C4/C6 remain open for a safe-summary and consent-storage decision, Bryce's CRM override/draft integration, C7 persisted approval, and C9 evaluation. See [the contract](docs/AI_INQUIRY_PROPOSAL_CONTRACT.md).

## M11 hosted sign-out follow-up — December 2, 2026

Lot reported completing a real password-plus-email-code staff sign-in after all four invited accounts were assigned `EMAIL_OTP` and mapped to individual admin roles. The app's Sign Out revoked its PostgreSQL session, but Cognito's managed-login browser session remained, so a new Sign In did not prompt again. This change adds the Cognito browser logout redirect after local revocation. Automated tests cover the URL, redirect, and role-bound local session revocation. Live browser sign-out/re-entry remains to be verified after deployment.

## C9 evaluation fixtures — December 2, 2026

The original 30 synthetic cases and scorer were prepared before live AI routes existed. See the current C9 results above. Lot took over label review and approved the revised expected labels on December 3. The live C4/C6 opt-in routes use S13's category-only input; no live inquiry message text is sent. Human review of C6 reply quality is separate from these classification scores.

## Live R9, S6, and M11 runtime verification — December 2, 2026

Enabled `INTEX_ENABLE_STAFF_AUTH`, `INTEX_ENABLE_CRM_INTAKE`, `INTEX_ENABLE_CRM`, and `INTEX_ENABLE_FIELD_REVIEW` on `intex-r12-production` (`Ready`/`Green`/`Ok`), with `STAFF_CSRF_SECRET` (`intex/r12/staff-csrf-secret-YSFK62`) and `INQUIRY_RATE_LIMIT_KEY` (`intex/r12/inquiry-rate-limit-key-piQdSq`) injected via Beanstalk `environmentsecrets`.

Live HTTPS checks on `https://intex.3-08.is404.net` verified:
- `GET /api/inquiries/status` → `200 {"available":true}`; `POST /api/inquiries` with `Idempotency-Key` → `201 {"received":true}`, same-key replay → `200` (no duplicate), modified-payload replay → `409`; `intex_app` readback on `intex-postgres-r12` confirmed 1 `inquiry` row before test-data cleanup (**R9** / **S6**).
- Anonymous requests to `/api/admin/reports`, `/api/admin/crm/inquiries`, `/api/staff/session`, and `POST /api/admin/reports` → `401`; `/api/field/reports` remains `503`.
- `GET /api/auth/login` → `302` to Cognito (`us-west-2_R3bK8iICf`) with `__Host-intex_oauth` (`Secure; HttpOnly; SameSite=Lax`). Interactive browser login/MFA/role round-trip remains to be exercised with an enrolled user.

## C7/C8 AI safeguards preparation — December 2, 2026

Added a fail-closed approval contract for exact AI draft revisions and a proposed service, privacy, cost and outage plan in [AI service and approval draft](docs/AI_SERVICE_AND_APPROVAL_DRAFT.md). Unit tests cover missing approval, stale/edited output, revoked approval and staff roles. No provider, live send/publish route, approval persistence, or manual-outage UI test exists yet; Bryce review and C9 model evaluation remain pending. C5 newsletters remain on hold.

## S13 AI privacy safeguard preparation — December 2, 2026

Added a standalone inquiry AI-input projector and tests that require separate AI-use consent and emit only fixed category labels. Tests show nested beneficiary details, private contact data and an unconsented photo cannot appear in the projected request. No provider is called, no AI-use consent is yet stored in the database, and no live inquiry route uses this module. Bryce review and inspection of the eventual provider request remain before S13 acceptance.

## S12 dated impact metrics — December 2, 2026

The configured public overview now calculates visit count, people served, and hours logged from approved, consent-eligible PostgreSQL field entries, with the latest included activity date. Unit tests cover the output and safety filter; the existing PostgreSQL field-review integration test now checks a known metric total and date, but needs a disposable database to run. Public activation still depends on the guarded field-review runtime and live verification; the default route stays empty. Bryce reviews the S12 card.

## R16/R17 evidence preparation — December 2, 2026

Drafted the [R16 infrastructure handoff](docs/R16_INFRASTRUCTURE_HANDOFF_DRAFT.md), [R17 submission and AI-disclosure checklist](docs/R17_SUBMISSION_CHECKLIST_DRAFT.md), and [C11 improvements / proposed Product Goal note](docs/C11_IMPROVEMENTS_AND_PRODUCT_GOAL_DRAFT.md). These are working documents, not submitted evidence or an approved Product Goal. PR #72 records the S15 isolated restore test and R8/R13 database install; the final R16 PDF still needs the complete sanitized CloudShell/console outputs and cost estimate. The R16/R17 live Trello cards and official portal were inaccessible in this drafting session; confirm exact acceptance criteria, upload fields, and deadline before final PDF/export/submission.

## S15 backup restore test & R8/R13 production DB install — December 2, 2026

Installed Jacob's R8 bootstrap (`db/bootstrap/create.sql`, `db/bootstrap/reference.sql`) and reviewed migrations `001`–`019` plus `021_website_stories.sql` (holding `022` due to its conflict with `006` and omitting sample `populate.sql`) on `intex-postgres-r12` as `intexadmin` via SSM. Verified **39 tables** in `public`, least-privilege `intex_app` DML grants across all 39 tables, and 3 `pillar` reference rows.

For **S15**, verified `intex-postgres-r12`'s 7-day automated backup schedule (`13:29–13:59` UTC), created snapshot `intex-r12-s15-verify-20261202`, and restored it into isolated private RDS instance `intex-postgres-r12-s15-test` inside `intex-r12-vpc`. Readback via `intex_app` matched primary (`39` tables, `39` granted tables, `3` pillars, `5` support types). Deleted `intex-postgres-r12-s15-test` with `--skip-final-snapshot`.

## M15 public page publishing activation path — December 2, 2026

Added an opt-in for the existing PostgreSQL page editor and marked the browser-only editing preview clearly. The runtime test verifies signed-out draft protection. A disposable PostgreSQL rehearsal verified that a saved headline stays private until an admin publishes it. Chromium verified that applying a browser draft does not affect the signed-out homepage. R12 activation and signed-in acceptance still depend on the R8 schema, M11 configuration, migration 018, and Lot’s rollout.

## S7 durable inquiry notification outbox — December 2, 2026

Added `db/migrations/023_inquiry_notification_outbox.sql`, `server/lib/inquiry-outbox.js`, and `server/lib/inquiry-outbox.test.js` for deduplicated inquiry acknowledgments and assigned-staff alerts with retryable failure tracking. Unit tests cover validation, deduplication, mock-transport delivery, and failure retention. Real email delivery remains incomplete until R8 schema rollout, inquiry/staff-assignment integration, and an SRCA-owned sender domain (`C10`) are available.

## M27 & S15 runbook refresh — December 2, 2026

Updated [the operator runbook](docs/RUNBOOK.md) to reflect the verified R12/R14 live cutover (`intex-r12-production`, `intex.3-08.is404.net` direct ALB HTTPS), `R13` least-privilege `intex_app` role (`intex/r12/app-db-secret-mzpqZb`), and `S15` 7-day automated backup schedule on `intex-postgres-r12` (`13:29–13:59` UTC, automated snapshots `available`) with isolated restore-test steps. S15 restore verification remains open pending `R8` schema installation and approval for the temporary recovery instance.

## M15/M16 shared page publishing — December 2, 2026

The live public content API returned empty overrides and the admin API returned 503. PR #70 added the
runtime switch for shared page content after diagnosis. This follow-up reports shared storage failures to
signed-in admins and exposes only fields rendered by the current public layouts.
The public endpoint reads committed overrides, and migration 018 and existing stored content are preserved.

Bryce owns [M15](https://trello.com/c/9TOqC1iV) and [M16](https://trello.com/c/LU4ja0Jt) with Lot reviewing.
Local PostgreSQL tests cover all shared editable fields, draft privacy, stale revisions, admin and
CSRF requirements, publication, discard, audit attribution and persistence across app restarts.
Bryce's browser rehearsal saved and rendered 131 shared fields and verified signed-out draft privacy,
page refresh and two server-process restarts with fictional data. The current field catalog also includes
the About title card added on `main` after that rehearsal; its updated test covers draft privacy and publication.
R8 and migration 018 are installed in the R12 database, and migration 022's schema conflict was reconciled
in PR #75. Production activation, reviewed runtime flags, and signed-in staff acceptance remain open.

## Android field app preview — December 2, 2026

Jacob built and installed the internal Android APK and confirmed that EAS Update delivered Preview 01 on his phone. The Expo source lives in `field-app-expo/`. Cognito sign-in and report persistence in the shared database still need end-to-end verification, and photo upload remains separate. [Trello evidence](https://trello.com/c/kMTaK6vH).

## R8 PostgreSQL handoff — December 2, 2026

Jacob prepared the base schema, lookup values, fictional samples, and verification procedure in [db/bootstrap](db/bootstrap/README.md). A clean PostgreSQL 18.6 run passed the 20-table, relationship, and constraint checks. Bryce and Lot can review the base against the ERD before Lot coordinates the R12 install. Migration 022 needs a separate fix for its conflict with the audit table from migration 006.

## M25 durable staff audit storage — December 2, 2026

Reconciled migration `022` with migration `006`'s existing JSON audit table so older CRM events remain readable. Updated CRM, site-content and story inserts to name columns, and field-review mutations now commit their audit events in the same transaction. Local unit and route checks cover sanitized records and guarded writes. M25 remains open for applying `022` in the R12 database, verifying denied-access/MFA and audit evidence over HTTPS, and Bryce's review. The draft mobile report route is still separate.

## Shared story production activation — December 2, 2026

Prepared a fail-closed runtime switch to mount the existing PostgreSQL story routes only with M11 staff authentication. A read-only R12 query on December 2 still found zero tables in the target `public` schema, and the live `/api/public/stories` endpoint returned `{"available":false}`. Publishing remains blocked until Jacob's R8 base schema, migration 021, staff enrollment and MFA, and live admin publish/signed-out read checks are complete. M16 is assigned to Bryce with Lot reviewing; M11 is assigned to Lot. The R8 card is assigned to Jacob, though its description still names Lot.

## Combined About and Our Work — December 2, 2026

Lot's Trello card “Complete about page and merge everything from both pages into 1” is In progress. The team approved the separate mockup. This branch replaces the two public page components with one photo-rich `/about` page and preserves old `/our-work` links as an alias. It retains approved-only metrics, published stories, verified pillar activity, business profiles, and university projects. Eight optimized organization photos total about 631 KB. M4/M5 remain Matthew's cards; verified leadership/registration/partner details, individual photo consent records and withdrawal controls still need follow-up. CI, PR merge, production deployment, and live verification are pending at this point.

## M11 opt-in runtime configuration — December 2, 2026

Added `server/lib/runtime-config.js` (composing `createInquiryRuntimeOptions`) and unit tests (`server/lib/runtime-config.test.js`) so `server/index.js` can read opt-in environment settings (`INTEX_ENABLE_STAFF_AUTH`, `INTEX_ENABLE_FIELD_REVIEW`, `INTEX_ENABLE_CRM`, `INTEX_ENABLE_CRM_INTAKE`) while staying fail-closed by default and throwing on partial or non-HTTPS configurations. Production remains closed until R8/migrations `012`–`016`, Cognito user enrollment, and end-to-end HTTPS acceptance are completed.

## R13 least-privilege RDS role and Secrets Manager — December 2, 2026

Attached `AmazonSSMManagedInstanceCore` to `intex-eb-instance-role` with Lot's approval to inspect private `intex-postgres-r12` (`MultiAZ: true`, `PubliclyAccessible: false`, `StorageEncrypted: true`, PostgreSQL `18.3`). Created least-privilege role `intex_app` (`LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT`) with `CONNECT`, schema `USAGE`, table `SELECT/INSERT/UPDATE/DELETE`, and sequence `USAGE/SELECT` grants (plus `ALTER DEFAULT PRIVILEGES` for `intexadmin`), and verified `CREATE TABLE` is denied (`permission denied for schema public`). Stored `intex_app` credentials in Secrets Manager (`intex/r12/app-db-secret-mzpqZb`), granted `intex-eb-instance-role` `secretsmanager:GetSecretValue`, and updated `intex-r12-production` `environmentsecrets` `DB_SECRET` from the master secret to `intex_app`. Verified `https://intex.3-08.is404.net/api/db-health` returns `HTTP/2 200 {"status":"ok"}`. Application tables (`R8` create/populate scripts and migrations) have not yet been applied to `intex-postgres-r12`.

## R9 deployed Contact form demonstration — December 2, 2026

Prepared an explicit production opt-in for the existing PostgreSQL-backed inquiry route and shared rate limiter. The default deployment remains closed. A read-only query from the running R12 app instance on December 2 returned zero tables in the target database's `public` schema, confirming that R8's base schema and lookup data have not been installed. R9 is not yet accepted: R8's schema and migrations 003/011, a protected limiter key, a live form submission, matching database row, reload/read evidence, and screenshots are still needed. Lot owns the card and Bryce reviews it.

## Admin review navigation and queue badges — December 2, 2026

The admin review update keeps University Projects on the public Our Work page and retains the direct
staff review route. The CRM has separate queue and directory controls, focused reply logging, and the
total unanswered count across all pages. Field Reports and Website Content use the same capped red
count badge. Page preview and consent actions sit with the content they affect.

## Shared public stories — December 2, 2026

Migration 021 adds PostgreSQL drafts and publication with revision checks and audit records. A verified editor
can save and reopen their own unpublished draft. Admins can review, publish, remove and withdraw media.
The homepage shows up to four stories and Our Work lists the complete public feed. Disposable PostgreSQL and
three independent Chromium sessions verified the draft and photo boundary, signed-out publication, edit and
republish, withdrawal and removal. The feature is on the review branch and is pending shared rollout.

## CRM follow-up queue — December 2, 2026

The CRM shows all unanswered, assigned-to-me, unassigned and overdue inquiries. Each row opens its inquiry
with email, copy and callback actions for authorized staff when contact consent was recorded. Saving a
response removes that inquiry from the queue and retains its response history. Migration 019 adds first
response attribution and channel. All 63 automated tests passed with disposable PostgreSQL databases.
The Chromium rehearsal verified that an existing donor's inquiry stayed queued after opening an email draft
and disappeared after an editor saved the reply. The queue and migration are for review.

## M15 shared page editing — December 2, 2026

Admins can save website copy, links and business profile changes as shared PostgreSQL drafts, preview
them privately and publish them atomically with a revision check. Staff continue to draft homepage posts
in the browser workflow. Automated API checks covered unsafe links, anonymous/editor denials, stale
publication, draft visibility and audit attribution. A separate signed-out browser saw the new headline
only after admin publication. Shared story/photo publication and durable rollback remain open.
The complete 62-test suite passed with disposable PostgreSQL databases. The production build and
documentation checks passed.

## M14 CRM record maintenance — December 2, 2026

Migration 017 adds contact archive and child-record revisions. The CRM now supports manual contact
creation, profile updates, note and additional contact editing, and admin archive, restore and removal.
PostgreSQL verification covered duplicate emails, stale revisions, role denials, retained inquiries,
child deletion, and durable archive audit records. See [CRM data operations](docs/CRM_DATA_OPERATIONS.md).

## R12 & R14 cutover verified — December 2, 2026

Updated `intex-github-deploy` (`intex-deployment` policy) with Lot's explicit approval to allow `s3:PutObject` on `resources/_runtime/_embedded_extensions/intex-team-308/*`, `s3:GetBucketPolicy` on `elasticbeanstalk-us-west-2-272175291884`, `ec2:DescribeLaunchTemplates`, and `autoscaling:SuspendProcesses`/`ResumeProcesses` on the R12 Auto Scaling group. `Run 46934740390` then succeeded (`deploy` in 1m0s), and PR #56 (`8fd7740`) auto-deployed cleanly to `intex-r12-production` (`Ready`/`Green`/`Ok`, two healthy targets across `us-west-2a`/`2b`, Multi-AZ `intex-postgres-r12` `available`).

Updated the `intex.3-08.is404.net` CNAME in the IS 404 DNS portal to `intex-r12-production.us-west-2.elasticbeanstalk.com`. External verification confirmed `1.1.1.1` resolves to the two-AZ ALB IPs, `http://intex.3-08.is404.net/api/health` returns `301` to HTTPS (`awselb/2.0`), and HTTPS requests to `/`, `/admin`, `/field`, `/api/health`, and `/api/db-health` return `200` directly from the R12 ALB without CloudFront. R12 infrastructure and R14 class-domain cutover are live; `R16` handoff PDF evidence and staff-auth/database rollout remain separate steps.

## M24 & S14 inventory refresh — December 2, 2026

Updated [the M24 service costs and ownership inventory](docs/COSTS_AND_OWNERSHIP.md) to reflect the December 1 R12 parallel environment (`intex-r12-production` two-AZ ALB and two `t3.micro` instances, Multi-AZ `intex-postgres-r12` with log export), Cognito user pool `us-west-2_R3bK8iICf`, rollback-window overlap, and open Expo/EAS confirmation from PR #53. Updated [the S14 build/configure/buy comparison](docs/BUILD_CONFIGURE_BUY.md) to reflect S14's December 2 `In progress` status and Lot's confirmation that SRCA has provided no monthly budget and owns no domain. Both remain open pending Bryce's review, live Cost Explorer/pricing readback, and client budget/domain decisions.
## M11 email MFA migration — December 2, 2026

Lot selected email MFA for invited team members. The callback now requires both verified tokens to prove a password and email-code challenge for the current sign-in, then checks the Cognito subject and active email MFA setting. Local tests cover missing enrollment and password-only/email-only token methods. `lotstarr@gmail.com` is verified as an SES sender in `us-west-2`; AWS approved production sending access on December 2 (case `179623341800862`), and the SES account dashboard shows a healthy account and a sending quota. An SES test message to `lotstarr@gmail.com` was accepted and received, but Gmail placed it in Spam: DKIM and SPF passed for `amazonses.com`, while DMARC failed alignment with the `gmail.com` From address. Resolve the sender domain before relying on email codes for the team. The Cognito pool has required email MFA only, SES-backed delivery, admin-only password recovery and disabled self-registration. It still has zero users. Staff routes remain disabled in the production entry point. Next: use a sender domain with aligned authentication, verify inbox delivery, invite and explicitly map staff, then test real login and revocation through HTTPS before enabling protected routes.

Prepared an SES Easy DKIM identity for `intex.lotholmstead.com`; verification is pending three Cloudflare CNAME records listed in [Cognito staff setup](docs/COGNITO_STAFF_SETUP.md). The user is choosing whether to use this domain for the staff sender. The current Cognito sender remains `lotstarr@gmail.com`, and no users were invited.

## Admin workspace release candidate — December 2, 2026

The release branch brings the updated review branch onto current main and keeps the fictional hosted
CRM preview. The local rehearsal launcher stays on the review branch. The default server still requires
separate staff-authentication and migration rollout before protected workflows can run on the shared site.
Shared browser-preview content publishing remains outside this release.
All 61 automated tests passed on the integrated code, with isolated PostgreSQL databases for CRM,
field review, university projects, and staff identity. The production build and documentation checks passed.

## Admin workspace feedback — December 1, 2026

The local rehearsal includes the updated workspace design, a report inbox and archive, database-backed
OKRs, linked CRM inquiries and contact pagination, a guided helper, and separate staff post drafting
and admin page editing. PostgreSQL migration 016 provides the new shared data. Website Content retains the
browser preview workflow while production publication and identity rollout await review.
The browser test covered staff and admin roles, publication to the preview, a manual progress edit,
approved-only automatic progress, atomic bulk approval, private photo handoff, and CRM note approval.
All 42 automated tests passed with PostgreSQL enabled.

## CRM inquiry details and rehearsal data — December 1, 2026

Extended the guarded inquiry history with intake context and added an opt-in fictional dataset
for Bryce’s M13/S4/S5 rehearsal. It covers all inquiry types and relationship statuses, repeat
contact history, assigned and unassigned contacts, and a first-response deadline. Production
review still needs the shared staff login integration, verified sender delivery, the approved
business calendar, and any remaining CRM CRUD scope. See the local staff rehearsal guide for setup.

## M11 local staff rehearsal — December 1, 2026

- Connected the admin workspace to real local server sessions for fictional Staff and Admin accounts.
  Sign-in requires a password and time-based authenticator code. Switching accounts revokes the old session.
- All 42 automated tests passed with PostgreSQL. The browser rehearsal signed in as both roles, verified
  password-only denial and logout, recorded a field report as Staff, denied Staff approval and CSV export,
  then approved the report and exported the CRM sample as Admin. The approved report was returned for the map.
  Staff saved a Website Content draft and Admin published it to the browser preview after switching accounts.
  University project access and the isolated S3 and C2 database tests passed.
- The default deployment still fails closed. Website Content publishing remains a browser preview. Lot owns
  M11 review. Production Cognito, invitations, recovery and complete HTTPS verification are still pending.

## C2 university milestone tracking — December 1, 2026

The staff University Projects queue now links to milestones for approved teams. Editors and admins can create
milestones, update their status, and record dated progress. Admins can record an SBD funding release with an
accounting reference. These entries track released funds. They do not initiate payment.

Disposable PostgreSQL and a 718px browser rehearsal verified Demo Pacific University after S3 approval.
The checklist milestone reached Complete, its report persisted, and a sample SBD 1,250.50 release with
reference DEMO-SBD-001 was visible after reload. The API denied access for unapproved teams and denied
editor funding writes, duplicate funding references and stale status updates. All 40 automated tests passed.
Live release awaits Lot's migration and staff access review.

## S3 university application scoring — December 1, 2026

Bryce chose a demo rubric for project fit, feasibility, team readiness and community benefit. Verified admins
can score each criterion from 1–5, save the 20-point review and explicitly approve the saved revision. Approved
reviews retain the scores, approving actor and approval time. Editors have read-only review access.

Two fictional applications scored 18/20 and 13/20 in disposable PostgreSQL. The first was approved by an admin.
Tests denied editor, viewer and anonymous approvals and blocked unscored, stale and already-approved writes.
A 718px browser rehearsal verified both saved scores, one admin approval and read-only editor access after reload.
Lot reviews S3 and the migration before live activation with M11. SRCA still needs to confirm the production rubric.

## Business profiles and university intake — December 1, 2026

- M7 adds purpose, employee count, start date and sustainability progress to the existing Our Work pilot profiles.
  Website Content uses the sample draft and admin preview flow. Unverified figures and dates remain blank in the catalog.
- S2 adds a staff project board and public team applications. Editors draft problems and read applications. Admins
  publish and close problems. Applicant contact details and proposals are visible only in the verified staff queue.
  Live intake awaits Lot's session and MFA adapter, reviewed migration, and deployment abuse controls.
- The 718px browser rehearsal verified a sample profile from staff draft through admin preview publication,
  and a university problem from draft through publication, application, staff review and closure.
  Test data stayed local. Both cards await team review and the relevant release checks.

## Bryce sprint follow-up — December 1, 2026

- M13 and S4 add staff-visible inquiry history, assigned owner, status, notes and additional contacts.
- S5 adds database-side type, status, pillar and owner filters, with a filtered admin CSV and durable export audit.
- C3 adds inquiry-level due and overdue states and a first-response action. The rehearsal uses Monday–Friday in
  Solomon Islands time. SRCA's holiday calendar remains unconfirmed.
- S8 records or withdraws report and photo permission in the staff workspace and requires a named guardian's
  permission for child consent. Shared website-editor storage and mobile photo upload are still open.
- M22 adds the consent-filtered results to the three Our Work pillars. R11 adds verified staff-only report counts.
  Live staff access and protected writes still need Lot's M11 identity adapter, security review and migration rollout.
- C2 depends on the approved-team workflow in S2/S3. No approved-team source was available to integrate.
- R5 snapshot from the live board at the start of this work: 34 Product Backlog, 16 Sprint Backlog, 22 In progress,
  2 Done and 0 Accepted. This is a current checkpoint. The FigJam connector limit prevented checking timed
  evidence, and the board exposed no R5 attachment. Product Owner acceptance and course submission remain open.

Local PostgreSQL tests verified all five status values, four CRM filters, admin-only audited export, clearing
the overdue flag, guardian consent, withdrawal, public pillar exclusions and anonymous metric denial. Browser
checks verified the CRM workflow, consent capture, both pillar results, staff counts and OpenStreetMap HTTP 200.

## CRM site preview — December 2, 2026

The existing Admin Preview now includes a read-only CRM with six fictional contacts and seven
inquiries. It shows the planned filters, contact history, consent details and overdue example.
The preview renders bundled sample data. The staff APIs still require production authentication
and are outside this preview. PR #44 contains the reviewed database rehearsal and real inquiry detail
changes on Bryce’s sprint branch.

## R12 parallel AWS environment — December 2, 2026

With Lot's billable-setup authorization, created CloudFormation `intex-r12-vpc` (`10.20.0.0/16`) with public and private subnets across two zones. Created `intex-r12-production`, a load-balanced Beanstalk environment with two healthy app targets, an ACM-backed HTTPS listener and a port-80 redirect. Direct-to-ALB probes returned 200 with valid TLS for `/`, `/admin`, `/field`, `/api/health` and `/api/db-health`. Restored `intex-postgres-r12` from snapshot into private subnets; Multi-AZ, managed password secret, backups and PostgreSQL log export are active. The reviewed GitHub workflow now targets the new environment. Its first fresh release found missing app-specific S3 and EC2 security-group read permissions on the GitHub deploy role; the narrow permissions were added and the release is being retried. Public class DNS still points to CloudFront and the old environment. R12 remains open until the fresh deployment, DNS cutover, visitor-facing checks, and handoff evidence pass. See [the migration record](docs/R12_DEPLOYMENT.md).

The December 2 rerun reached both R12 instances but rolled back when Beanstalk's production `npm install` returned `ETARGET` for `@babel/code-frame@^7.29.17`. The GitHub bundle omitted the root lockfile even though CI used it. The release fix adds `package-lock.json` to the bundle. The temporary S3 diagnostic trail is stopped. A fresh GitHub release and public DNS cutover remain open; do not count R12 as complete until both pass.

## M11 shared login-start limiter — December 1, 2026

Added a PostgreSQL sliding-window limit for public OAuth starts, with concurrent two-instance verification in an isolated database. The login route now requires the limiter and returns 429 with retry guidance or 503 on store failure. The production entry point remains closed. M11 still needs origin HTTPS, production migrations/configuration, deliberate user enrollment/access grants and real end-to-end MFA/role acceptance.

## M11 opt-in integration — December 1, 2026

Wired the Cognito login router, session status/logout and common role verifier into an explicit `createApp({ staffAuth })` option. An Express integration test covers the full mock-provider round trip, anonymous denial, viewer write denial, role changes from the database and revocation. The production entry point does not supply this option. M11 remains open for origin HTTPS, login-start abuse limits, production migrations/configuration, real staff TOTP enrollment, access grants and end-to-end acceptance evidence.

## M11 Cognito setup and callback preparation — December 1, 2026

With Lot's approval, created and verified the invite-only Cognito user pool, public code/PKCE client, active managed-login domain, required TOTP MFA and default branding. There are zero users. Prepared an unmounted callback router with one-time PostgreSQL state, token and nonce verification, and an enrolled-TOTP check before session issuance. Local tests use fake Cognito responses and a disposable PostgreSQL fixture; a real staff login has not been demonstrated. The production staff routes remain closed. Next: secure the CloudFront-to-origin HTTPS path, apply migrations, configure the runtime, enroll a test staff user, and exercise login/MFA, role denial, CSRF, logout and revocation end to end.

## M11 session status and logout preparation — December 1, 2026

Prepared guarded session status and logout endpoints using the shared PostgreSQL role adapter and session-bound CSRF check. Tests cover anonymous denial, token delivery, CSRF denial, revocation, and cookie clearing. These endpoints remain unmounted in production. Cognito login/callback, verified MFA enrollment, HTTPS origin, access grants and full staff-route acceptance are still required.

## M11 cookie write guard — December 1, 2026

Added a session-bound HMAC CSRF token and exact HTTPS-origin validation for future cookie-authenticated writes. The verifier continues to deny writes without complete configuration. The token delivery endpoint, trusted Cognito login/MFA, logout, access grants, origin HTTPS, audit integration, and staff acceptance tests remain open. Production staff routes remain closed.

## M11 revocable session preparation — December 1, 2026

Added a PostgreSQL-backed opaque session store with eight-hour expiry, revocation, hashed bearer tokens, and a secure host-only cookie. The identity verifier supplies read-only sessions to the existing staff role adapter; cookie-authenticated writes remain closed pending CSRF protection. A real identity provider, required MFA configuration, login/callback/logout routes, access grants, origin HTTPS, and end-to-end staff acceptance tests remain open. No production staff route is enabled.

## M11 staff role mapping — December 1, 2026

Prepared a nullable access-role migration and a server-side adapter that maps a trusted, MFA-complete subject to the current database role on every request. The shared SQL's `staff_role` job titles remain separate. This is an integration contract for Bryce and Jacob, not completed M11: no Cognito user pool, login, session, revocation, CSRF, audit events, origin HTTPS or production route activation exists. Next: agree the identity provider and grant procedure, then implement login/session verification against the actual staff schema before opening a route.

## S6 shared inquiry limiter — December 1, 2026

Added an opt-in PostgreSQL sliding-window limiter to the public inquiry route. It requires a shared random HMAC key, stores only bucket digests and timestamps, returns 429 with `Retry-After` on a burst, and fails closed with 503 on store errors. A disposable PostgreSQL 18 test verified concurrent decisions shared by two limiter instances; route tests verified the 429/503 responses. On December 1, the combined inquiry/contact and limiter tests passed against the team’s shared IS 402 setup SQL plus reviewed migrations in an isolated local database. PR #36’s main-branch CI and deploy jobs passed. The default production entry point still leaves inquiry intake disabled. S6 remains open until realistic thresholds and production activation are reviewed and the live route is verified.

## Website Content and public map polish — December 1, 2026

The editor shows the highlighted public section and updates it as staff type. The page and tool controls
use the site's colors. The public map uses wider hover summaries and a labeled keyboard-accessible town list.
Browser checks covered the reported 718px width, desktop layout, live edits and saved drafts.

## M22/M6 approved reports on the impact map — December 1, 2026

The review branch projects approved, consent-eligible reports to one pin per recognized town. Pins use city
centers. Admins can add a public summary during approval, and visitors can hover for a quick view or select
the pin for the full dated activity list. Private report text and exact coordinates stay out of the feed.
Bryce owns M22. Lot reviews the approval and consent rules, and Matthew reviews the public UI.

PostgreSQL and browser tests verified grouped pins, hover summaries, keyboard town selection, and exclusion
after edits, consent withdrawal or deletion. Pending, rejected and unconsented sample reports stayed off the map.

Apply migration 005 with the preceding field migrations for the local preview. The deployed entry point
keeps the empty map response until the team enables the reviewed database and authenticates staff.

## M22 field report management — December 1, 2026

The admin workspace supports adding a dated report with activity, project, city-center coordinates, multiple
categories, measurements and notes. It reads the original recorder, field GPS, photo IDs and consent data.
Admins can approve, reject, correct or remove records. Corrections require fresh approval and deletions retain
the record and review history without counting it in results. Bryce owns M22 and Lot reviews it.

PostgreSQL tests verified access, saved coordinates, category links, stale revisions, consent, and exclusion after
editing or deletion. A browser rehearsal added a report with two categories and a measurement, approved it,
edited it back to Pending, and removed it.

The pushed repository contains only the mobile shell. The available M19 requirements and IS 402 SQL guide
the handoff to Jacob. M11 sign-in, M20/M21 sync and uploads, and the approved public map projection remain open.

## M13 inquiry-to-CRM review branch — December 1, 2026

Bryce's M13 branch saves submitted inquiries and looks up the linked contact by normalized email. Disposable
PostgreSQL 18 testing verified concurrent retries, two inquiries linked to one contact, consent validation,
rejection of changed retry payloads, and a private CRM lookup using the existing staff guard. A browser rehearsal
submitted a sample business inquiry from Contact and found the linked email and message in CRM. Lot reviews M13.
Pending production handoffs are M11 verified staff sessions, S6 shared abuse controls, and reviewed migration
rollout. M13 sends no email and leaves S4/S5 relationship editing and export open.

## M22/M14/R11 field review slice — December 1, 2026

Bryce's review branch connects the staff Field Reports queue to PostgreSQL when a real session adapter is supplied.
The queue shows a pending count. Admin decisions update the entry and record the reviewer in one SQL statement.
The public overview counts reviewed, consent-safe field visits and removes a visit after a consent withdrawal.
The map and pillar pages still need an agreed safe public projection. Lot reviews and owns the M11 session adapter.

The PostgreSQL 18 rehearsal verified anonymous denial, editor write denial, approval, rejection, repeat-decision
handling, two photo consents for the same person, duplicate rejection, and withdrawal. Browser checks verified
staff draft, admin publish, rollback, and the existing external OpenStreetMap tile requests. A browser rehearsal
also approved and rejected seeded reports and displayed the resulting visit count using the original schema
plus both migrations and an isolated test principal.
The default entry point keeps private routes closed and the public read empty. Next, Lot and Jacob should agree
the identity and report contracts and review the migrations before deployment.

## M15/M16/S8 review branch — December 1, 2026

Staff editors can save website page and homepage post drafts in the admin preview. Admins can open a draft preview,
publish saved drafts, and restore earlier published versions. Publishing validates consent for replacement photos and
stories. Staff and admins can withdraw consent, which removes retained preview copies. Bryce owns the cards and Lot
is the reviewer. Try both roles under `/admin` → Website Content, using fictional content only.

The shared staff API remains closed pending Lot's verified session and MFA integration. Shared PostgreSQL drafts,
audited publication, public reads, and deployed acceptance are open. The separate IS 402 workbook, ERD, and setup SQL
matched on 20 tables. A temporary PostgreSQL 18 database passed the CRM relationship, deduplication, status, and
overdue-response checks. The setup script is a classroom reset and is unsuitable as a production migration.

The M22 review slice adds a migration for per-photo consent and the associated R6/R7 artifact revisions are
available for review. The shared model still needs a source for published content versions and a verified identity
link for staff before M14 can back the editor.

## M27 runbook refresh — December 1, 2026

Updated the operator guide to distinguish the merged browser-only admin editor and version history from real authenticated staff workflows, and linked the merged M24 inventory instead of calling it an open PR. In a fresh worktree, `npm ci`, the documentation check, 32 tests and a production build passed; the `npm run dev` walkthrough has not yet been performed by an unfamiliar teammate. GitHub deployment run [46752276647](https://github.com/BYUISJC-team-308/INTEX/actions/runs/46752276647) succeeded for M25 PR #33, and the HTTPS `/api/health` endpoint returned 200. M27 remains open for Bryce's admin review and that teammate walkthrough.

## M25 audit event handoff — December 1, 2026

Added a schema-independent audit event builder and tests for a minimal, bounded event shape. It rejects email-shaped identifiers and strips extra fields such as request bodies and tokens. This is preparation for Bryce's and Jacob's authenticated routes; no audit event is yet persisted or emitted from a real route. M25 remains in progress pending M11, durable audit storage, route-level edit/export/denial evidence, Bryce review and end-to-end HTTPS.

## S14 comparison proposal — December 1, 2026

Prepared [the build/configure/buy comparison](docs/BUILD_CONFIGURE_BUY.md) for CRM, site management and transactional email, with vendor price links and a conditional PERN + SES recommendation. No account, service, DNS record or production setting was changed. The live card is assigned to Lot in Product Backlog with Bryce as reviewer. S14 remains open pending Bryce's workflow/schema review, SRCA's budget and domain ownership decisions, and a complete M24 cost range.

## M11 access helper — December 1, 2026

Prepared a server-side role guard and isolated negative tests for missing/forged identity, invalid sessions, MFA-incomplete principals and viewer/editor/admin permissions. Existing admin and field APIs stay closed. M11 is still open: Bryce and Jacob must agree staff schema and field rights; a real session/MFA adapter, route integration, audit evidence and end-to-end HTTPS are not implemented. This is a reusable boundary, not deployed staff authentication.

## M16 browser preview version history — December 1, 2026

Website Content records saved page changes and homepage posts with scope, timestamp and preview role. Admins can review and restore earlier versions. Restores create new versions and consent withdrawals remove the affected content from retained versions. Existing preview data becomes the starting version once the first changed save is made. Bryce owns M16 with Lot reviewing. The history stays in the demo browser pending M11 and shared audited storage.

All 22 tests, the production build and the project map check passed. Browser testing verified historical preview, restore, undo of restore, the staff read-only history view, persistence after reload and withdrawal from earlier versions.

## M15 public content editor — December 1, 2026

The admin editor now starts with the existing public copy and previews the same components used on the public routes. It includes shared branding and mission, editable photo slots, and homepage posts. Bryce owns M15 and Lot reviews. Preview saves stay in browser storage. The production publication handoff still needs M11 staff access, audited storage, and consent-safe public reads.

The browser rehearsal checked all four public page previews, a saved home headline, a consent-checked post, and the public page's separate content. Existing main-page text matched the live public site on Home, About, Our Work and Contact in the release build.

The admin preview renders all sections immediately. The public site's scroll animation uses its own observer, which the preview does not mount.

## M15 admin preview release candidate — December 1, 2026

The browser-only Website Content editor is live on the class site's `/admin` page from PR #25 and deployment run 46701467333. Use the preview role selector to submit as staff and publish as admin in the same browser. Bryce owns M15 and Lot reviews. Production login and private data access remain an M11 handoff with Lot.

The `feature/admin-brand-refresh` branch gives that preview the public homepage's cream and navy palette, shared heading and body fonts, logo, card styles, and green accents. It groups the preview instructions and role selector beside the workspace heading.

## Pull request flow simplification — December 1, 2026

PR #23 merged at `32258c0` after Lot approved the exact protected change. It replaced the mandatory Codex review and custom merge gate with one PR `check` job and GitHub native auto-merge for eligible routine PRs. The overlapping trusted checks and repeated sandbox test/build run were removed. GitHub's `main` branch now requires only `check`, still requires the branch to be current, and still enforces protection for admins; no admin bypass was needed. Repository auto-merge is enabled, but must be opted into for each eligible PR after inspecting its diff. The [main-branch deployment run](https://github.com/BYUISJC-team-308/INTEX/actions/runs/46700522515) passed both `check` and `deploy`; the HTTPS home page and `/api/health` returned 200. This status-only PR is a smoke test of the native auto-merge path. Selective Codex review remains available, and course teammate-review evidence remains separate.

## Public site incremental release — December 1, 2026

Lot approved releasing Matthew's four-page public site foundation through PR #22. The first Codex review found that static impact figures bypassed the approved-results boundary, the mock contact form falsely reported submission, and search metadata used a placeholder host. The release branch now displays impact figures only after the public overview endpoint returns published results, presents the contact form as unavailable until persistence is connected, and uses the current class hostname in the sitemap. The merged M6 map shell appears on the home page with an empty public dataset pending approved entries. Real inquiries, approved metrics/map entries, final media/content, and organization-owned domain remain follow-up work. CI, fresh review, merge, and deployment are still to be verified for this head.

## M6 impact map shell — November 30, 2026

Prepared an interactive Solomon Islands map and public API empty state on a feature branch. The map has no real SRCA markers or photos. A proposed approved-entry contract and negative fixture tests document the remaining handoffs. M6 remains incomplete until Bryce's M22 approval/consent flow and Jacob's field data are integrated, pending/rejected/withdrawn records are absent from the real API, and Matthew reviews the UI. No production change or Trello acceptance was made by this work.

## S7 notification preparation — November 30, 2026

Prepared two safe message templates and stable logical delivery keys, verified only with a mock transport. S7 remains open: no mail was sent, and there is no persisted inquiry trigger, assigned-staff destination, durable outbox/provider, authenticated email sender domain, or failure/retry integration test. Lot owns AWS; the class website hostname is live, but SRCA has no domain it owns for sending mail. No production or Trello state changed by this branch.

## S6 inquiry protection preparation — November 30, 2026

Prepared normalization, retry identity and sliding-window decision helpers with tests. S6 remains incomplete: no live inquiry endpoint, PostgreSQL uniqueness/transaction, or shared-store rate enforcement exists yet. Matthew M12 and Bryce M13/M14 must agree the request/persistence contract and provide real integration evidence. No production or Trello state was changed by this branch.

## Admin homepage mock

Bryce's admin prototype covers M15 and provides previews for R11 and M22. The local `feature/admin-home-mock` branch adds the Overview, Field Reports, Website Content, and CRM tabs at `/admin`. It uses fictitious records and browser-local post edits. CRM shows an empty state.

The project map, production build, and three foundation tests passed. In a browser, the tabs and sample details opened, and post creation, editing, deletion, and persistence after reload were verified. The mock does not complete the linked cards. Connecting real reports and publishing requires Lot's staff-authentication and backend work and Jacob's field-report integration.



## M25 security preparation — November 30, 2026

Added a short threat model and a regression test that protected staff/field APIs reject multiple HTTP methods and a forged client role while authentication is absent. The class hostname now has viewer HTTPS and a redirect. M25 remains open: actual MFA/roles, audit events on real edits/exports, and origin HTTPS still depend on M11, Bryce/Jacob integration and R14. The November 30 board handoff recorded both M11 and M25 in Sprint Backlog. No protected route was opened and no production change was made.

## M27 operator documentation draft — November 30, 2026

A runbook draft now documents the actual foundation setup, release checks, troubleshooting and admin/field limitations. M27 remains open: Bryce must review the admin instructions, an unfamiliar teammate must follow them, and real procedures must be added as admin and field workflows land. No staff workflow or production feature was claimed complete by this documentation change.

## Custom HTTPS live — November 30, 2026

`https://intex.3-08.is404.net` now serves the public, admin, and field shells through the existing CloudFront distribution. The group DNS CNAME points to CloudFront; the exact-hostname ACM certificate in `us-east-1` is issued and attached. Public tests returned HTTP 301 to the same HTTPS host/path/query, successful certificate verification, and HTTPS 200 for `/`, `/admin`, `/field`, `/api/health`, and `/api/db-health`. The GitHub deploy workflow still targets `intex-production` Beanstalk. CloudFront reaches that origin over HTTP, and the environment remains single-instance in the excluded `10.10.0.0/16` VPC. R12 and the full R14 course handoff remain open pending the compliant VPC, two-AZ ALB, origin HTTPS/redirect, and evidence. Instructor permission for INTEX use of the class namespace remains to confirm; SRCA does not own the class domain.

## R12/R14 domain preflight — November 30, 2026

Read-only AWS inspection found the INTEX environment and RDS in VPC `10.10.0.0/16`, exactly the CIDR excluded by IS 404, and confirmed the INTEX environment is single-instance without its own load balancer. Added a domain decision and compliant-VPC migration plan to the M24 inventory PR. No domain was purchased, AWS resource changed, or R12/R14 card marked complete. The $16/year `.org` quote and candidate availability are point-in-time Route 53 checks.

## M24 cost and ownership inventory — November 30, 2026

Drafted [the evidenced service inventory](docs/COSTS_AND_OWNERSHIP.md) for Bryce's review. Lot confirmed he owns the AWS account, SRCA has not set a monthly budget, and SRCA has no domain it owns. The class hostname is live for the website. November Cost Explorer charges are account-wide and include a separate CougarCalc lab, so an INTEX-only monthly estimate and client-budget comparison remain open. The live Trello board now has 18 work cards in Sprint Backlog and 52 work cards in Product Backlog, plus a sprint-goal card and two planning cards; the seven-card count in Lot's dated workflow is a historical snapshot. M24 remains in Sprint Backlog and is not accepted.

## AI merge activation

PR #8 and the live-evidence correction in PR #17 merged after clean current-head Codex reviews and passing CI. Paid review credits are enabled by Lot's authorization. Trusted PR CI passed during live verification. The Actions bot's review mention did not start Codex; agents must request a missing current-head review through their user-authenticated GitHub connection. This documentation PR tests automatic merging and deployment dispatch after that review. Its creation alone does not establish those final steps succeeded.

## AI merge setup — November 30, 2026

Lot authorized replacing routine teammate approval with AI review plus passing CI and automatic merge/deployment. Prepared the guarded merge workflow, policy tests and docs/AI_REVIEW.md. Trust, deployment and build-toolchain changes are excluded from routine automatic merging and require separate Lot approval. Codex's authenticated summary on PR #6 completed with no findings for `f3285c8`; PR #6 was then merged using that result and its successful CI. This does not establish final branch-settings or live automation verification; record those observations after setup.

## Shared instruction setup — November 30, 2026

Prepared repository startup/source instructions, per-account access verification, and dated Lot workflow/dependency references. These documentation changes do not establish that teammates have loaded them or can reach external sources. Each teammate must update a clean checkout after merge, start a new task in this repository, and run the TEAM_START verification prompt. Live Trello member assignments observed November 30: R6/R7 Bryce, R8 Jacob; those descriptions still name Lot and need reconciliation. No Trello assignment was changed.

This pass inspected main at `297941de615e7e179cbd009c55b20805e277f0d6` and found the three-area foundation and existing documentation checks. Open PR #3 touches overlapping ownership/status documentation; its merge conflict/scope must be reconciled separately. No production state was reverified or changed for this documentation setup.

## Prior implementation and deployment report

The following existing report is retained as historical context, not a fresh verification by this documentation change.

PR #4 is merged into main. It created public, staff admin, and mobile field spots at `/`, `/admin`, and `/field`, with separate React feature folders and Express API modules. The public overview has an explicit empty state; staff and field API boundaries remain closed until authentication exists. AWS resources for INTeX are in us-west-2: a separate single-instance Elastic Beanstalk environment, private PostgreSQL 18 RDS instance, dedicated security groups and instance role, managed database secret, and a GitHub OIDC deployment role restricted to this repository's main branch. The existing monthly AWS budget is $15; this is an alert, not a spending cap.

PR #5 is merged. Its GitHub Actions deployment initially exposed missing permissions in the deployment role; those were corrected for the Elastic Beanstalk bucket, environment object prefix, CloudFormation stack, and Auto Scaling read. The failed deploy job was retried successfully. GitHub Actions confirmed the deployed commit and live health endpoint; Elastic Beanstalk reported version `297941de615e7e179cbd009c55b20805e277f0d6`, Ready status, and Green/Ok health. The live `/`, `/admin`, `/field`, `/api/health`, and `/api/public/overview` paths returned HTTP 200; `/api/admin/reports` returned the intended closed HTTP 503. For the current deployment status, use the Actions run linked in [docs/DEPLOY.md](docs/DEPLOY.md) and the AWS environment health, not this historical snapshot.

After PR #6 merged, a new-version GitHub deployment exposed a further dependency in Elastic Beanstalk's downstream operations. Associating the existing `intex-eb-service-role` as the environment operations role resolved it. The [main-branch GitHub run](https://github.com/BYUISJC-team-308/INTEX/actions/runs/46557501141) then deployed commit `2c6fcab10f24756b8fab23a16cba3a8fe8249180` without an admin starting the release. AWS reported Ready/Green; `/`, `/admin`, `/field`, `/api/health`, and `/api/public/overview` returned HTTP 200, while `/api/admin/reports` returned the intended HTTP 503. This is the first verified fresh-version release through the shared GitHub workflow. Check the latest run for the current state.

Next: verify the deployed `/`, `/admin`, `/field`, and health endpoints. Build actual staff authentication with MFA and roles before opening staff or field APIs. Complete the normalized schema/ERD, approved-results query, offline draft/sync workflow, and feature work through separate reviewed PRs.

Live AI-merge verification observed that the pull_request_target workflow run API reports the PR head SHA. Trusted CI evidence now names both the tested head and base in its immutable artifact instead of assuming run.head_sha identifies the base. Regression checks use the observed GitHub payload and reject evidence for a different base.

## Public website foundation — December 1, 2026 (in progress on `feature/public-page-design`)

Built the four-page public website front-end foundation for Solomon Rise & Care Association (`/`, `/about`, `/our-work`, `/contact`) inside `client/features/public/` with cream/navy/green/gold design tokens, View Transitions + one-time scroll reveals, inline SVG visuals, `PLACEHOLDERS.md`, and `docs/PUBLIC_SITE_README.md`. The static metrics were removed after review, and the contact page displays an unavailable state until PostgreSQL `POST /api/inquiries` persists messages. `GET /api/public/overview` remains empty pending approved reports, and `/api/admin/*` plus `/api/field/*` remain closed. PR #22 is under review for release.
# M20 Android report sync

Prepared the shared backend intake, migration, access guard and retry handling. Use migration 020 to avoid conflicts with CRM migrations 017–019. Submission requires email MFA, a field group and an editor or admin database role. Activation in Oregon, staff mapping, live email MFA claim verification and a real Android-to-PostgreSQL test are pending. The current class endpoint stays closed.
# Staff invitation preparation — December 2, 2026

Created the [Product Backlog card](https://trello.com/c/Dv7XszsC) for admin-approved staff and admin accounts. The new opt-in server route, Cognito invitation service, audit write and hosted admin form are on `feature/admin-approved-staff-invites`. Local tests and build pass. The live feature remains off pending Bryce/Jacob review, Lot's approval of the Beanstalk role's Cognito permissions, and a real email/MFA acceptance test. See [the activation guide](docs/STAFF_INVITATIONS.md).

## Temporary reviewer sign-in — December 3, 2026

The unprompted `/demo` workspace was removed and replaced by `/review`, a username/password presentation form. A successful login creates only a browser-tab reviewer session and exposes Overview, Field Reports, Website Content, CRM, University Projects, and Staff Accounts. Website changes remain in that browser; staff, CRM, report, university, and funding records are fictional preview data. It creates no Cognito user, MFA exception, or staff session and makes no protected API requests. Access expires automatically after December 5, 2026 at 11:59 p.m. MST. Full-workspace deployment and live verification remain pending.

## University fallback-slug fix — December 3, 2026

PR #192 makes the public project detail and application routes accept the same `problem-<id>` fallback returned by the project list when a database slug is absent. Parser tests cover numeric IDs, fallback slugs, ordinary named slugs, zero, empty, and values outside PostgreSQL `integer` range. S3/C2 live acceptance remains pending until this PR passes CI, merges, deploys, and the signed-in workflows are exercised.

## Field Notes photo review and Android installation

The web and Android clients sync consented review copies and retry missing photo positions. Admins can open them before recording their decision. Migration 033 adds private storage in the existing database. The Android installation button and expandable steps use the field page’s existing palette.
