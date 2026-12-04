# Decisions

## University Projects and public updates

Keep university project management in Website Content, with the current applications, rubrics, milestones, and funding workflows. New editorial posts use the Updates or Businesses destination. The Updates feed combines approved blog posts with existing public updates by publication date and preserves existing story links.

## Temporary password-only TA sign-in

Use an invite-only Cognito pool separate from the staff pool for the instructor-approved grading period. The live web app accepts only the configured TA subject and enforces the same fixed deadline for logins and active sessions. The staff pool and field sign-in still require MFA. The temporary account cannot administer staff access.

## Super Admin permissions

A staff identity with the verified Super Admin flag gets the effective Admin role for all staff routes and clients. The stored staff role remains available for account management. MFA, session, CSRF, and Super Admin–only checks still apply.

## Enable University Projects Admin Tab & Public Intake (S3/C2) — December 3, 2026

- Restored the **University projects** (`#university` -> `UniversityBoard`) tab in `client/features/admin/AdminApp.jsx` so staff/admins can manage open projects, rubrics, application scoring/approval (`S3`), and approved-team milestones/progress/funding releases (`C2`).
- Added `INTEX_ENABLE_UNIVERSITY=true` opt-in wiring in `server/lib/runtime-config.js` (requiring `INTEX_ENABLE_STAFF_AUTH=true` and reusing the shared PostgreSQL inquiry rate limiter for public student applications).

## Client-language public page revision — December 3, 2026

Use the client presentation **Solomon Rise & Care - BYU IS Students** as the current wording source for public mission, focus areas, program totals, who the organization serves, Orchard Charities funding, and the job-first model. Present the three public focus areas exactly as **Education**, **Clean water & shelter**, and **Job creation**. Explain food support with the presentation's eligibility language rather than implying an undefined recurring benefit. Use only publishable photos from the central consent registry; the About education chapter may use the confirmed classroom image from the Education folder.

## Windows verification and Android launcher

Intercept the Bedrock runner's subprocess only inside its test. This exercises the CLI argument and payload contract without relying on an executable shell fixture. Compare the generated project map after normalizing checkout line endings. The field-review tests use the current rehearsal staff fixture and independent identifiers for private Android data and public project names.

Use a solid navy color resource for the Android adaptive icon background. Expo gives an image layer precedence over the color, so the previous light-blue background image must be omitted from the configuration.

## Offline Android report editing

Android downloads an editable snapshot of an owned report by ID. The server exposes only editable fields and the content revision. Pending, unlinked reports can be edited while preserving entry type, location evidence, photos, and consent. A PostgreSQL row lock serializes edits. A receipt keyed by report and operation ID preserves the result across reconnects. The revision advances on content changes, including when an admin chooses an incoming version.

## Illustrative impact-map photos — December 3, 2026

For the client presentation, keep map locations, totals and activity notes sourced from approved field reports. When a report has no eligible image, show a program-matched photo from the existing publishable client photo library with a visible **Illustrative** badge and a caption stating that it is not tied to the selected report. Never inject fallback photos into the public API or represent them as report evidence. A consent-approved report photo automatically replaces the illustrative image.

## Field report photo review

Show uploaded photos inline in staff review. Limit Field Notes photo access to admins with the existing consent checks. Staff attach photos to pending reports through Edit report, and the editor uses the saved revision returned by the attachment endpoint so it can reject stale edits.

## December 3, 2026 — Shared public, Admin, and Field Notes theme

- Treat the public website as the visual source of truth across the product: warm cream page backgrounds, white elevated cards, navy headings and primary actions, green success/staff accents, and gold highlights.
- Keep semantic states recognizable inside that palette. Admin roles use navy, staff roles use green, super-admin roles use gold, and destructive actions retain the shared error red.
- Use the public site's serif display treatment for headings and the sans-serif treatment for controls and body copy. The browser Field Notes landing and Android app use the same palette, rounded cards, borders, spacing, and focus treatment without changing authentication, permissions, report sync, or other workflows.

## Professional impact map — December 3, 2026

Use approved field reports rather than mock impact pins. Group reports at town-level catalog coordinates, expose only reviewed summaries, dates, public project and pillar labels, and show one optional report photo only while report-level, photo-level and guardian consent remain active. Never publish submitted GPS or private notes. The public map uses branded count markers, program filters, verified totals and an accessible location list.

## December 3, 2026 — S11 offline edit conflicts

- When `POST /api/field/reports` receives a conflicting payload or different staff owner for an existing report ID, record the incoming submission in `mobile_field_report_conflict` (`db/migrations/037_mobile_report_conflicts.sql`) and audit it before returning `409 report_id_conflict` (with a savepoint fallback when migration `037` is not yet installed).
- Admins resolve open conflicts side-by-side in `/admin` (`GET /api/admin/reports/mobile/conflicts` and `POST /api/admin/reports/mobile/conflicts/:conflictId/resolve` with `keep_existing` or `use_incoming`), recording a `report.mobile_conflict_resolve` audit event. The Expo app marks `409` responses as `conflict` (`Conflict sent to admin review`).

## Public cookie notice — December 3, 2026

Show a plain-language notice about the existing essential staff authentication cookies. Do not present advertising or analytics consent controls while the site has no such cookies or trackers. Remember notice dismissal in browser-local storage so the public privacy statement remains accurate: public pages do not set cookies.

## CRM inquiry workspace

Contact categories use the latest inquiry type. The follow-up queue filters by inquiry type before pagination and combines those filters with its existing owner and due-date views. The directory shares the same type labels as the public form. Keep one relationship status per contact and show the existing combined Partner/Donor option until migration 036 adds separate choices.

Staff record replies and save notes directly. The CRM and public inquiry form no longer offer AI assistance. The runtime no longer configures AI routes for production CRM sessions. Keep existing consent and draft records in the database for historical review.

## New SR&C Brand Logos Across Public, Admin & Field — December 3, 2026

- Added transparent, tight-cropped `client/public/assets/brand/logo-color.png` (and `logo-white.png`) from the approved logo files and updated `shared.header.logo` (`server/lib/website-fields.js`), `PublicLayout.jsx`, `client/App.jsx` (admin header), `client/field/index.html`, and `client/public/field/service-worker.js` to use `/assets/brand/logo-color.png` with proportional `.src-brand__logo` sizing.

## December 3, 2026 — Use SR&C as the displayed organization shorthand

- Use `SR&C` in public, staff, and Field Notes UI. Keep lowercase internal storage keys and CSS identifiers stable. Normalize saved website copy after deployment so previously published text matches the source.

## Team Fix List, Shared Short-Name Constant, Admin Management (Migration 034), and Visual-Friction Pass — December 3, 2026

- **Single organization short-name constant (`N1`, `server/lib/org-brand.js`):** Centralized `ORG_SHORT_NAME = 'SR and C'` (flagging the team note conflict between `"SR and C"`, `"SC&A"`, and the client deck's `"SR&C"`) with idempotent PostgreSQL migration script `scripts/update-org-short-name.js` and an automated test blocking deprecated variants across public, admin, and Expo field app UI strings while keeping internal identifiers unchanged.
- **Photo library & consent enforcement (`H1`, `H2`, `A1`, `A4`, `server/lib/photo-library.js`):** Added the client-approved outdoor community hero photo (`/assets/home/hero-outdoor-group.jpg`, focal `center 60%`), Home community/family photos, and cropped crew-at-work update photo (`/assets/home/job-crew-work.webp`, focal `center 36%`) to the central photo library; standardized uniform `4:3` rounded crops on About and kept unconsented `founders.webp` and `education.webp` blocked publicly in Admin until written guardian consent is recorded.
- **Additive migration `034_admin_management_and_updates.sql` (`B1`, `U1`, `A7`):** Added ordering/archiving/versioning to `business`, normalized 3NF `review_rubric` + `review_rubric_item` tables attached to `university_problem` (with opt-in `show_rubric_publicly`, default `FALSE`), and `website_update` + `website_update_version` tables with 4 flagged evergreen `is_sample = true` updates, admin-only one-click sample removal, consent/alt-text publish gates, and dynamic `/sitemap.xml`.
- **Contact C1–C4, Link Cleanup & Visual-Friction Pass:** Centered and widened Contact and University application forms (`56rem`), removed redundant cross-page links while keeping unified green bottom Contact CTA boxes (`#23633E`, zero footer top border), removed stacked map padding/divider gaps, applied uniform green left accents to all Recent Updates, aligned `organization_role` requiredness across form and CRM intake (`server/lib/crm-intake.js`, `crm-contacts.js`), and tightened shared vertical rhythm.

## Named page drafts and editorial image uploads

Website Content saves each submitted edit as a named draft. Admins preview drafts individually and review selected IDs in one revision-checked transaction. Overlapping drafts with different values need separate approval. Migration 035 adds the queue and photo permission records. Existing drafts remain available for review as a single earlier submission.

Editorial image uploads use bounded JPEGs with recorded permission and retain the existing asset as a default. Only approved uploads reach the public content feed. Withdrawal clears the image from current content, queued changes and history.

## Website post destinations

Use the existing staff story workflow for blog posts, business posts, and university problem briefs. The saved destination determines which page receives the publication, and older stories default to About. University briefs carry a public evaluation rubric and use the existing post review permissions. The separate university application workflow continues to manage project applications and reviewer scores.

Make a post selects a destination at creation. Edit posts manages saved work, and post review uses the same queue controls as page review. Post approvals and discards validate every selected revision and commit together. Discarding a draft leaves its published version in place. Editors can delete their own unpublished drafts. Admins control published posts. The separate Updates manager continues to control the Updates archive and its About section.

## Staff Workspace UX Round 2: Profile Popover Overflow, Super Admin Role Picker & Red Removal Banner — December 3, 2026

- Changed `.admin-home .admin-intro` to `overflow: visible; z-index: 20` (with `border-radius: inherit` on `::before`) so the header profile popover renders unclipped above the navigation bar.
- Extended `createStaffInviter` (`POST /api/admin/staff`) and `createStaffMemberUpdater` (`PATCH /api/admin/staff/:id`) to support `super_admin` when `actorIsSuperAdmin` is true (`403 super_admin_protected` otherwise), and replaced the native `<select>` in `StaffInvites.jsx` with a color-coded `RoleSelector` (green Staff, blue Admin, purple Super Admin).
- Added a red `.staff-toast--danger` variant for staff removal confirmations while preserving the **Click here to undo** action.

## Field Notes browser landing — December 3, 2026

Serve `/field/` as the same Android download and installation page for signed-in and signed-out visitors. Keep its Admin workspace link at `/admin`, where the existing session determines whether the workspace or welcome screen appears. Retire the browser report form and unregister its service worker without clearing browser report storage; existing browser drafts may need manual recovery. Android report capture and sync remain in the native app.

## Staff Workspace UX Polish, Profile Menu & Removal Undo — December 3, 2026

- `/api/staff/session` now returns the signed-in member's `name`, `email`, and `isSuperAdmin` alongside `role` and `staffId` so the Admin header displays a compact initials/privilege profile pill with **Sign out** tucked inside a click menu (`StaffSignIn.jsx`).
- Replaced the inline invitation card with a **+ Invite member** modal (`StaffInvites.jsx`), removed redundant helper lines, enlarged **Current team**, and added a 3-second top-of-screen green confirmation banner with **Click here to undo** (`POST /api/admin/staff/:id/restore`, restoring `auth_subject` + `access_role` from the `staff.remove` audit record and re-enabling Cognito access).

## Field report titles — December 3, 2026

Use the submitted Field Notes **Project or business** value as the admin report title, including after the submission is linked to a catalog project. Reports entered in Admin use the selected project's name. Keep the activity description in the report details.

## Field Notes return link — December 3, 2026

Keep a persistent Admin workspace link in the `/field/` header. It leads to `/admin` whether the field user is signed in or needs to sign in there.

## One-click Field Reports review — December 3, 2026

Admins save approvals and denials directly from the pending queue. Field Notes approvals use unique matches for the submitted project, town and pillar. If a submission cannot be linked safely, retain its approval and details in staff history. Denials use the submitted report and the review audit. Public results still follow the existing publication rules.

## Staff header Field app link — December 3, 2026

- Keep the public website separate from staff navigation. Show Staff admin and Field app tabs only after sign-in. On the signed-out welcome page, show one Download the field app action leading to Field Notes, where visitors can choose the approved Android preview APK and expand the collapsed installation steps if needed; hide that action during MFA verification. The Overview installation guidance remains available for Android users.

## Staff welcome screen — December 3, 2026

Show organization context, staff sign-in, invitation guidance, and a public-site exit only while signed out of `/admin`. Keep the signed-in workspace focused on staff tasks. Do not send access requests to the public contact form or a personal test inbox; a designated admin or super admin handles invitations.

## Staff Accounts Table, Role Filter, Privileges View & Super Admin — December 3, 2026

- Added `db/migrations/031_staff_super_admin.sql` (`staff_user.is_super_admin`) with backward-compatible `42703` fallbacks in `staff-identity.js` and `staff-invites.js` so login and team listing stay available during rollout.
- Regular Admins can promote/demote or remove other Admins and Staff, while Super Admins are protected from regular Admin demotion/removal (`403 super_admin_protected`). Staff (`editor`/`viewer`) remain denied (`403`) from all `/api/admin/staff` controls.
- Upgraded `StaffInvites.jsx` ("Current team") to a structured table with `All`/`Admins` (blue)/`Staff` (green) role filter buttons, color-coded role circle pills, a collapsed-by-default **Show all privileges** panel, and a single **Edit** modal per row (`PATCH /api/admin/staff/:id` for name, email, role, and access removal).
## Field Notes review and Android distribution — December 3, 2026

- Review submitted reports in Field Reports. Use the checkbox as confirmation of capture consent. Admins can approve with the required project, city and pillar match while photos remain on the phone. Keep story and photo publication subject to the existing separately recorded consent rules.
- Admins may deny an unmatched submission with a reason. Store that staff-only reason separately from the intake fields used to compare phone retries. Denied submissions appear in Past reports and remain excluded from public results.
- Keep the Android testing APK at a stable GitHub prerelease asset URL. Link to the download from `/field` and point the existing signed-in Overview installation section there.
- Use Admin and Staff as the visible roster labels and preserve the server-side roles accepted for M11. Keep CRM reply, editing, history and optional AI actions within the existing contact workspace.

## Staff Role Toggle & Re-Invite Support — December 3, 2026

- Added `PATCH /api/admin/staff/:id/role` (`createStaffRoleUpdater`) so admins can toggle another active member between `editor` (`staff`) and `admin`, with self-change and last-admin protections and atomic `staff.role_change` audit logging.
- Updated `createStaffInviter` so previously removed accounts (`auth_subject IS NULL`) can be re-invited without hitting `already_exists` on the retained historical `staff_user` row.

## December 3, 2026 — Enable shared Stories after production schema and auth verification

- Enable `INTEX_ENABLE_WEBSITE_STORIES` on `intex-r12-production` after confirming staff authentication and migration 021. Keep drafts private until Admin publication and use a clearly labeled synthetic post for live acceptance. Apply the additive CRM migration 030 so staff can save an optional secondary contact email without changing the primary inquiry match key.

## Public and staff navigation — December 3, 2026

Keep the public website at `/` and staff workspace at `/admin` with separate navigation. The staff logo links within `/admin`; the workspace and sign-in page do not link to the public website. Android installation guidance belongs in the signed-in Overview instead of a browser Field App link. Do not publish a QR code until the team records a stable, approved APK install URL.


## Shared Field Notes form and browser entry point — December 3, 2026


Serve the team’s installable PWA at `/field/` as a small entry point with a dedicated app-shell service worker. Use the existing MFA-backed staff cookie and CSRF verifier for browser intake. Keep Android bearer authentication and the existing private report inbox. Both clients share the field definitions, validation, submission format and idempotent report IDs. The signed-in account owns each local queue entry. Keep older Android rows without a recorded owner on the device and out of automatic sync.

Staff can enter local project and community names when they are offline. Reviewers still match those names to the canonical records. Capture GPS automatically when the device has already granted access. Staff can request GPS from the form or enter their community if GPS is unavailable. Keep precise submitted GPS in staff review and use the matched city center for the public map. Apply migration 032 to allow business hours in review.

Capture permission before selecting a photo and record names against each photo or story. Keep image files on the device. The December 3 product scope defers resumable transfer. Record the remaining acceptance gaps on the live field cards when evidence is available.

## Admin-Only Staff Access Removal — December 3, 2026

- Added admin-only staff removal (`DELETE /api/admin/staff/:id` via `createStaffRemover` in `server/lib/staff-invites.js` and `StaffInvites.jsx`) to revoke active `staff_session` rows, clear `auth_subject` and `access_role` on `staff_user` (preserving historical attribution/audit foreign keys), write a `staff.remove` `staff_audit_event`, and disable/sign out the Cognito user.
- Enforces self-removal prevention (`409 cannot_remove_self`) and last-admin protection (`409 last_admin`).

## CRM note drafts and secondary email — December 3, 2026

Staff editors may edit or discard their own unapplied note drafts. Admins may edit, discard or approve any unapplied draft. A row version and pending-state check guard each action against concurrent edits and approvals, and mutations commit with sanitized audit events. The CRM keeps secondary email separate from the primary inquiry-matching address. Migration 030 adds the optional field. CRM profile reads and edits work before the migration and the secondary field appears when storage is ready.

## M22 field report review — December 3, 2026

Use the existing Past reports list with separate Approved and Rejected filters. Confirm rejection before changing the report status. Display visit date and submission time separately in staff details. Apply the existing whole-report consent rule for story entries to headline totals as well as the map and pillar activity. Keep report-to-story handoffs in the private draft workflow.

## M15, M16 and S8 story acceptance — December 3, 2026

Show disabled shared story publishing in the hosted editor and keep browser-only drafts in the local preview. Render text-only stories without example photos. On a failed public-feed recheck, clear previously loaded stories because their current publication status is unknown. Shared story storage remains an explicit, authenticated runtime setting.

## M13, M14, S4, S5 and C3 CRM acceptance — December 3, 2026

Search active or archived contacts by literal name or primary email, combine the search with the existing filters, and apply it to admin CSV exports of the active directory. Send search terms in a JSON request. Expose the existing role-protected related-contact operations on contact records. Use the established reversible archive for contact removal and retain inquiry history. Overdue tracking continues to use weekdays in Solomon Islands time pending the client holiday calendar.

## M15 and M16 page editor — December 3, 2026

Publish confirmation precedes the shared page write. Store page snapshots and restores alongside the existing revision and audit transaction, starting with the publication present when migration 029 is installed. The About image picker uses the reviewed asset library. The three current business profiles accept editorial summary and narrative overrides through shared drafts. Approved business measurements and report-derived results continue to come from their respective data sources.

## R11 and M14 dashboard — December 3, 2026

Calculate the inquiry total across the entire unanswered queue before limiting the Overview preview to five contacts. Use the existing authenticated CRM request so the total and the preview come from one database snapshot. Limit sample field reports to the labeled demo preview. Keep OpenStreetMap for public base tiles and the staff report metric behind verified access.

## Final public site audit: Accountability stub, Get involved paths, image consent hygiene, and copy polish — December 3, 2026

- **Built-but-hidden Accountability page (`/accountability`):** Added `AccountabilityPage.jsx` with editable `"Where funds go"` summary and 3 document slots (`title`, `date`, safe `url`) in `server/lib/website-fields.js`. Both `/accountability` and its footer link stay completely hidden publicly until staff publish real content (`hasAccountabilityContent`), while admins can draft and preview it in `/admin#website-content`.
- **Get involved paths on Contact:** Added a lightweight, admin-editable 3-path `"Ways to connect"` strip on `/contact` (Supporters & funders → `"Talk with us"` preselecting `?type=donor`; University student teams → `/university-projects` + `?type=university`; Businesses & organizations → `"Partner with us"` preselecting `?type=business`), with zero donation asks and no extra top-level nav item. Added hidden-when-empty Board/Leadership, Legal Registration, and Confirmed Partners fields on About.
- **Image truth & child-consent hygiene:** Visually audited all 11 repository images and confirmed zero AI-generated place photos; removed `founders.webp` and `education.webp` (which contain identifiable children) from `APPROVED_BANNER_OPTIONS` and flagged them explicitly in `docs/IMAGE_CREDITS.md` and `PLACEHOLDERS.md` for SR&C guardian-consent confirmation. Added SR&C's verified adult `wash-tank-construction` and `block-laying-crew` slide photos to the approved banner library.
- **Final copy polish:** Corrected hero headline and `<title>` to parallel, accurate phrasing (`"School fees, clean water, and first jobs for families in the Solomon Islands."`), replaced inaccurate `"schools"` references with `"school fees"`, and kept the locked Home intro and mission statement byte-for-byte unchanged.

## User-testing feedback fixes, humanized copy, security headers, and admin Website Content editability — December 3, 2026

- **Zero public placeholders or "coming soon" apologies:** Cleared all bracketed all-caps tokens (`[FUNDING_RANGE]`, `[APPLICATION_DEADLINE]`, `[FOUNDER_NAMES]`, etc.) and `"coming soon"` strings from public renderers and content defaults; optional fields hide their elements cleanly when left empty in admin, enforced by automated tests in `client/features/admin/publicContent.test.js`.
- **Empty map & metrics behavior:** Approved field reports (`/api/public/overview`, `/api/public/map`) always take precedence. When zero approved field locations exist, `ImpactMap` displays only the admin-editable city-level Honiara base pin (`"Honiara, where our team is based"`) or hides the entire section if cleared. When zero approved field-report metrics exist, Home displays admin-editable SR&C program baseline totals (`105`, `977`, `110`, `65`, `600+`) honestly labeled `"As of November 2026 · Source: SR&C program data"` (never as field reports), or hides the section completely if cleared.
- **Privacy policy & Contact fix:** Added plain-English `/privacy` (`PrivacyPage.jsx`, editable in admin with `"Last updated"` date and optional contact email falling back to Contact form), linked it from the Contact consent text, Contact page, and footer, and fixed the Contact intro copy to reflect live inquiry availability.
- **Footer hygiene, `noindex`, and Express security headers:** Removed `/admin` and `/field` links from the public footer and from `robots.txt` (documented portal URLs in `docs/RUNBOOK.md`), added `<meta name="robots" content="noindex, nofollow">` in `client/App.jsx` plus `X-Robots-Tag: noindex, nofollow` and standard security headers (`HSTS` without `includeSubDomains`/`preload`, `nosniff`, `X-Frame-Options: DENY` / `SAMEORIGIN` on `/admin/content-preview`, `Referrer-Policy`, `Permissions-Policy` granting geolocation only on `/field*`, and `Content-Security-Policy`) in `server/lib/security-headers.js`. Moved `index.html`'s inline reveal script to `/assets/js-init.js` so `script-src 'self'` requires no `'unsafe-inline'`.
- **Single-format hero video:** Fixed `useHeroVideo.js` to choose one single format via `canPlayType` and set `video.src` once (`preload="metadata"`) so browsers never fetch both `.webm` and `.mp4`.
- **Humanized copy & full Website Content editability:** Replaced abstract headlines (`"Opportunity, with dignity."`) with concrete, plain wording while keeping the locked Home intro and mission statement verbatim; made per-page titles, meta descriptions, approved banner image library selectors, focal points, scrims, privacy policy, map base marker, and optional metadata editable through the existing PostgreSQL Website Content draft/publish/audit flow (no ephemeral uploads; S3 upload follow-up documented in `docs/RUNBOOK.md`).

## Public site redundancy purge, Home trim, and shared PageBanner — December 3, 2026

- Enforce one canonical home per public fact across the site: removed the duplicated mission blockquote, verbose pillar cards, `"What we learned"` box, `"Plainly stated"` box, and multi-sentence teaser copy from `HomePage.jsx` (bringing Home to ~220 visible words while preserving the locked 126-word intro word-for-word), and removed the duplicated business-pilots accordion and legacy `UniversityProjects.jsx` widget from `CombinedAboutPage.jsx` (replaced with one plain link to `/businesses`).
- Removed the redundant `"Contact"` text link from the header navigation bar in `PublicLayout.jsx` so the header has four navigation links (`Home · About · Businesses · University projects`) plus the `"Get in contact"` CTA button (keeping `/contact` intact for the live inquiry form and footer).
- Added a shared `PageBanner` component (`PageBanner.jsx`, `page-banner.css`) for Businesses (SR&C `cafe-team-meeting` photo capped at native 844px width so it never upscales), University Project Board (original <4 KB inline SVG line-art map of the Solomon Islands archipelago with five-pointed star motif), Contact & Photo Credits (intentional navy-to-blue gradient with faint hibiscus-and-star watermark fallback), while leaving About's existing title card photo untouched and keeping Home's `useHeroVideo` progressive video + `/assets/about/islands.webp` poster intact.
- Added `/credits` (`CreditsPage.jsx`, `imageCredits.js`) linked from the footer and documented all assets and exclusions (including excluding `children-community.jpg` without guardian consent) in `docs/IMAGE_CREDITS.md`.

## AI Inquiry Triage, Reply Drafts, Donor Updates & Safeguards (S13, C4–C8) — December 2, 2026

- Implemented the opt-in AI assistance suite behind `INTEX_ENABLE_AI_ASSISTANCE=true` (`server/routes/ai.js`, `server/lib/ai-provider.js`, `server/lib/ai-store.js`, `db/migrations/028_ai_assistance.sql`), keeping production AI disabled until Bryce/SRCA approve Bedrock activation and cost/budget limits.
- **S13 Privacy Boundary:** `ai_use_consent` is stored separately from `contact_consent` on `inquiry` (`028_ai_assistance.sql`). Only fixed category labels (`sanitizeInquiryForAi`) or approved, consented field/story summaries (`sanitizeNewsletterSources`) may be sent to Amazon Bedrock; pending/withdrawn items and PII are blocked.
- **C7 Human Approval Gate:** All AI drafts (`inquiry_reply` and `public_content`) are stored as `pending_review`. Editing a draft increments its `revision` and revokes any prior `ai_approval`. Outbound SES reply sending and newsletter publication both require `authorizeAiRelease` against trusted PostgreSQL rows.
- **C8 Outage Fallback:** Bedrock timeouts, 429s, and 503s return `503 { error, manualFallback: true }` without mutating inquiries or drafts, preserving the manual CRM workflow.
- **C5 Sources & Prompt Alignment:** `listApprovedNewsletterSources` reads approved, consented `field_entry` + `field_entry_review` rows (excluding `Fictional test report`); post-provider schema failures classify as `ai_invalid_response` (`503 manualFallback`).

## C10 SES DNS & MAIL FROM verified — December 2, 2026

- Verified `intex.lotholmstead.com` in SES `us-west-2` with DKIM, custom `MAIL FROM` (`mail.intex.lotholmstead.com`), SPF (`v=spf1 include:amazonses.com ~all`), and DMARC (`_dmarc.intex.lotholmstead.com`) in Cloudflare, plus a live SES test email (`010101a23a605bed-b05adbe6-4012-4e47-990c-5ae67471e482-000000`). Keep `intex.lotholmstead.com` documented as a temporary team demo sender until SRCA owns a domain.

## S7 inquiry delivery integration — December 2, 2026

- Lot approved `intex.lotholmstead.com` as the intended sender domain for S7. The sender address and domain must match in runtime configuration; real sending remains off until SES identity, DNS authentication, IAM permission, and controlled-recipient delivery are verified.
- Queue the submitter acknowledgment in the same PostgreSQL transaction as a new inquiry. Queue a staff alert for its current authenticated owner, or when one is later assigned. Stable inquiry-and-owner keys deduplicate browser retries and repeated assignments. A failed queue insert rolls back intake; a failed mail send leaves the committed inquiry and a retryable outbox row.
- Use an opt-in SES v2 transport and a per-instance polling worker with PostgreSQL claims, capped retries, backoff, and provider message IDs. Do not include inquiry free text or contact details in the staff alert. SES delivery is at least once around a worker crash after provider acceptance; do not claim exactly-once email delivery.

## December 2, 2026 — Exclude explicitly labeled test visits from public impact

- Treat the exact approval summary `Fictional test report` as a test marker in the shared public
  field-report query. Preserve the review decision and its evidence in staff history and Android
  sync. Use the same filter for the public map, visit count, measurements and pillar activity.

## December 2, 2026 — Review matched Android reports in the admin queue

- Match Android free text to a canonical project, city or town and impact pillar through an admin
  action. Retain the submitted labels and recorder. Copy the existing report measurements only
  when the field schema supports them. The public location comes from the selected city reference.
- Uniquely link each mobile source record to one field entry and synchronize review status in the
  same transaction as the existing single or batch review. Keep Android stories and reports with
  photos in the mobile inbox until the evidence can be reviewed.

## M25 CRM audit coverage — December 2, 2026

- Audit every successful older CRM mutation using the same sanitized event contract as CRM maintenance. Commit the mutation and audit insert in one PostgreSQL transaction; if audit insertion fails, roll back the mutation. Do not create a successful edit event for a rejected or no-op write. Keep anonymous denial at the authorization boundary without a database audit write per hostile request until retention and abuse policy are agreed.

## December 2, 2026 — Surface pending Android reports in staff review

- Use the guarded mobile sync table as the source for a read-only inbox in Reports awaiting review.
  Keep the original mobile ID for finding and verifying a submission after a retry.
- The existing field-entry workflow handles approval, consent and publication. Mobile project and
  community values are free text and require an agreed mapping to the normalized review data
  before mobile entries can enter that workflow. Report metrics include both pending queues.

## Progressive Home hero looping video backdrop — December 2, 2026

- Add a full-bleed progressive video backdrop to the Home hero (`HomePage.jsx`, `useHeroVideo.js`, `hero-video.css`, `HERO_VIDEO` in `client/features/public/config.js`) without committing multi-megabyte video files to Git.
- Keep first paint free of video bytes: the poster `<picture>` (or navy gradient fallback when files are absent) is the LCP element; video `<source>` elements attach in JS only after `load` + `requestIdleCallback` when `prefers-reduced-motion`, `saveData`, and slow connection (`slow-2g`/`2g`/`3g`) checks pass, selecting `hero-sm.mp4` (480p) at `<= 640px`.
- Overlay existing `home.home-hero.*` content unchanged over a directional navy scrim (`74% → 62% → 24%` horizontal + `22% → 58%` vertical, `>= 5.9:1` AA even against pure white frames), dissolve opacity softly at loop boundaries, auto-pause offscreen/background tabs, and provide a WCAG 2.2.2 44×44px Pause/Play control whenever playback is active.

## Our Businesses and University Project Board — December 2, 2026

- Add dedicated public routes `/businesses`, `/businesses/:slug`, `/university-projects`, `/university-projects/:slug`, and `/university-projects/apply`, with a five-item top-level nav (`Home`, `About`, `Businesses`, `University projects`, `Contact`) and two plain-text teasers on Home (~37 words, no boxes) so Home stays calm and lean.
- Define "progress toward self-sustaining" honestly without invented percentages: a four-stage track driven strictly by `business.status_code` (`exploring` → `planning` → `pilot_active` → `operating`, with `paused` shown separately), plus an optional "monthly revenue vs. monthly costs" line shown only when approved field reports supply both numbers with an as-of date and source.
- Exclude sample university projects (`is_sample = TRUE`) from any production public API response (`NODE_ENV === 'production'`); display them outside production only with explicit `"Sample project"` badges and never allow live applications to sample or unapproved problems.
- Extend the 3NF PostgreSQL schema additively via migrations `024_businesses.sql` and `025_university_board_extended.sql` (documented in [docs/BUSINESSES_AND_UNIVERSITY_SCHEMA.md](docs/BUSINESSES_AND_UNIVERSITY_SCHEMA.md)) so existing university migrations `008`–`010`, Bryce's `UniversityBoard.jsx` / `UniversityMilestones.jsx`, and all existing tests remain backward compatible.

## R12 release serialization — December 2, 2026

- Queue only one GitHub deployment to `intex-r12-production` at a time, without cancelling a running update. Wait for Beanstalk `Ready` before submitting the next version, and skip a queued run when its commit is no longer current `main`. The latest commit includes earlier merges; older reruns must not roll the environment back. Keep the existing CI gate, version check, and HTTPS health checks.

## R12 deployment policy restoration — December 2, 2026

- Keep `intex-r12-production` at `AllAtOnce` until the GitHub deploy role's permissions are deliberately reviewed. A trial of `Rolling` with fixed batch size 1 was reverted because the deploy role lacks `elasticloadbalancing:DescribeTargetHealth` and `elasticloadbalancing:DescribeTargetGroups`; subsequent application releases failed and caused version mismatch health alerts. Changing IAM permissions requires Lot's separate approval under the team PR policy. Avoid overlapping releases while this policy is in place.

## About title card editing — December 2, 2026

- Give the redesigned title card its own field IDs. The prior About introduction IDs remain assigned to the Who We Are section, so an existing edit to that section does not replace the new title card.
- Use the shared page editor for title card text, photo description, and links. Preview photo replacement stays under the existing consent and browser storage rules.

## C4/C6 private AI proposal contract — December 2, 2026

- Add pure constructors for bounded triage labels and private reply drafts from an injected AI response, after S13 consent/allowlist validation. They do not call a provider or send/publish; C7's exact-draft approval remains a separate future integration. The current structured input cannot support content-based triage or personalized replies, so C4/C6 stay open pending a reviewed safe-summary contract, persisted consent, CRM override/audit, provider and C9 evaluation.

## Hosted staff sign-out — December 2, 2026

- Revoke the application's PostgreSQL session first, then navigate the browser through Cognito's `/logout` endpoint with the configured client ID and registered `/admin` sign-out URL. Clearing only the app cookie leaves the managed-login browser session active and can silently sign the person back in. Keep the existing CSRF-protected `POST /api/staff/logout` as the revocation step.

## C9 evaluation preparation — December 2, 2026

- Use synthetic, hand-labeled inquiry examples before testing C4/C6. Keep owner queues as proposals, not staff assignments, and score each field's coverage separately from accuracy. Treat reply drafts as requiring human review; do not infer draft safety from label accuracy. No real inquiry or external AI output enters the repository fixtures. The current S13 allowlist omits message text; content-based model evaluation waits for a separately reviewed safe-summary contract.
- Lot requested a synthetic-only exploratory model benchmark and a Codex-assisted label review on December 2. The offline runner may send only validated, hand-written fixture messages to Bedrock; it may not read CRM inquiries or enable an application provider. This does not relax S13 for live data or replace a production safe-summary/consent review. Keep raw model predictions and scored output in evidence storage, outside the repository.

## Production runtime secrets via Beanstalk environmentsecrets — December 2, 2026

- Inject `STAFF_CSRF_SECRET` (`intex/r12/staff-csrf-secret-YSFK62`) and `INQUIRY_RATE_LIMIT_KEY` (`intex/r12/inquiry-rate-limit-key-piQdSq`) through Elastic Beanstalk `environmentsecrets` (referenced by `intex-eb-instance-role`) alongside `DB_SECRET`, keeping all runtime keys out of plaintext Beanstalk environment properties and Git.

## C7/C8 optional AI safeguards — December 2, 2026

- AI suggestions remain draft-only. A verified staff member must explicitly approve the exact draft revision and content before any future external send or publication; the gate itself performs no delivery. Proposed Bedrock use, data allowlist, cost assumptions, and manual outage fallback are documented in `docs/AI_SERVICE_AND_APPROVAL_DRAFT.md`. No provider or live AI workflow is active; C5 newsletters remain on hold.

## S13 AI input boundary — December 2, 2026

- Future inquiry-assistance requests use `sanitizeInquiryForAi` as a fixed allowlist: inquiry type, pillar labels, and support-type labels only. Contact permission alone is insufficient; the server must load a separate, current AI-use consent record from trusted storage. Messages, names, email, beneficiary details, precise locations and photos are excluded, even when supplied in nested input. This payload cannot support content-based triage or personalized replies; those would need a separately reviewed safe-summary contract. This preparation does not configure an AI provider or authorize a production send.

## S12 dated public impact metrics — December 2, 2026

- When field review is configured, calculate field-visit counts and allowlisted `People Served` and `Hours Logged` totals from current, approved, consent-eligible field entries. The displayed `asOf` is the latest included field activity date. Do not publish revenue, employee totals, pending/rejected/deleted entries, entries with withdrawn or incomplete consent, or manually entered headline figures through this API. The default unconfigured route remains empty.

## S15 isolated recovery verification — December 2, 2026

- Verified `intex-postgres-r12` backup/restore in `intex-r12-vpc` by restoring snapshot `intex-r12-s15-verify-20261202` to a private, single-AZ recovery instance (`intex-postgres-r12-s15-test`), comparing schema/grant/reference row counts against primary via `intex_app`, and deleting the recovery instance immediately after verification.

## Public page publishing gate — December 2, 2026

- Mount the PostgreSQL page editor with `INTEX_ENABLE_WEBSITE_CONTENT=true` and verified M11 staff sessions. Use migration 018 and the existing staff audit table. Keep the explicitly labeled browser preview in the demo and rehearsal workspaces. Signed-in production admins see a storage error if shared page editing is unavailable.
- M15/M16 remain chosen client Must Haves because staff need to update the public site without developer help and review drafts privately. Edit only fields used by the current public layouts and preserve retired field rows. Shared page photos and version restoration remain separate scope.

## S7 durable inquiry notification outbox — December 2, 2026

- Add migration `db/migrations/023_inquiry_notification_outbox.sql` and `createInquiryNotificationOutbox` in `server/lib/inquiry-outbox.js`. Enqueueing uses `planInquiryNotifications` with `ON CONFLICT (notification_key) DO NOTHING` so inquiry retries do not duplicate messages. A worker claims pending rows atomically before delivery, and failed sends stay retryable. Real outbound delivery remains gated on an authenticated SRCA sender domain (C10) and SES configuration.

## Android field app source — December 2, 2026

- Keep Jacob’s Expo app in `field-app-expo/` with its own dependencies and EAS configuration. This lets the team review and reproduce Android work in the shared repo while keeping the Expo build separate from the PERN web deployment.
- Keep the existing EAS project and Android preview channel linked. Coordinate the mobile sign-in and report API contract with Lot before connecting to shared AWS resources.

## R8 PostgreSQL bootstrap

- Install the 20-table R8 base and reference values before applying the numbered migrations. Keep fictional examples in the disposable rehearsal database so the AWS install begins with empty application records and publication queues.

## M25 durable staff audit storage — December 2, 2026

- Migration `022` extends the existing `staff_audit_event` table from migration `006`. Its sanitized JSON event remains the source of truth, and generated columns support indexed queries without losing older CRM events. The new audit store and the CRM, site-content, story and field-review writers use explicit columns. Field-review mutations and their audit records commit in the same transaction. Apply `022` only after `006`; production migration and HTTPS acceptance remain with the AWS operator.

## Story API production gate — December 2, 2026

- Mount the shared story routes only with `INTEX_ENABLE_WEBSITE_STORIES=true` and the verified M11 staff session. Keep the public feed disabled by default. Enable after the R8 base schema, migration 021, staff enrollment, and authenticated publish plus signed-out read checks are complete.

## December 2, 2026 — combine About and Our Work

- Lot and the team approved the separate photo-rich About mockup for production. Combine organizational story, island context, all three work pillars, results/accountability, and ways to get involved at `/about`; keep `/our-work` as a legacy URL that lands on the matching About section. This changes the brief's separate pillar-page presentation to a continuous story with fewer navigation steps while preserving the required pillar substance.
- Keep the existing header, footer, contact page, admin content provider, published stories, approved pillar activity, business details, university board, and published-only metrics. Country-context figures are labeled separately from SRCA results. Missing board/legal/partner evidence is described as pending confirmation rather than invented.
- Organization-supplied photos are approved for use by Lot. The local optimized copies came from the team-reviewed mockup. The production photo workflow still needs per-image consent records and a withdrawal mechanism; remove affected assets through a code release if consent is withdrawn before that workflow is integrated.

## M11 opt-in runtime configuration — December 2, 2026

- Added `createRuntimeAppOptions` in `server/lib/runtime-config.js` (composing `createInquiryRuntimeOptions`) and wired it into `server/index.js` startup. All staff auth, field review, CRM, and inquiry intake routes remain disabled unless explicitly opted in via `INTEX_ENABLE_*` environment variables with complete HTTPS origin, 32-byte secret, and Cognito settings; partial configurations fail closed at startup.

## R13 least-privilege PostgreSQL role — December 2, 2026

- Run `intex-r12-production` against a dedicated least-privilege PostgreSQL role (`intex_app`: `NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT`, DML-only table/sequence grants, `CREATE TABLE` denied) via Secrets Manager `intex/r12/app-db-secret-mzpqZb` in Beanstalk `environmentsecrets` (`DB_SECRET`), rather than the RDS master `intexadmin` secret. Keep `intexadmin` for schema/migration administration only.

## R9 public inquiry runtime gate — December 2, 2026

- Use the existing Contact form and PostgreSQL inquiry transaction for the deployed database write demonstration. The normal server keeps intake closed unless `INTEX_ENABLE_CRM_INTAKE=true` and a protected, shared `INQUIRY_RATE_LIMIT_KEY` of at least 32 bytes are supplied. An invalid key stops startup rather than opening an unprotected route.
- Do not enable the flag until production migrations 003 and 011, the shared rate limiter, consent text, and a labeled test-submission procedure are verified. The public acknowledgment contains no contact data; private CRM reading remains behind the separate M11 staff-authentication gate. Bryce reviews R9 evidence before acceptance.

## Shared public stories — December 2, 2026

- Chosen to let SRCA staff draft stories privately and let admins publish an approved version that any visitor
  can read. Store the draft, current publication and compressed JPEG images in the existing PostgreSQL database.
  Keep permissions private and audit publication, removal and withdrawal. The public feed reads published
  content only and serves the current approved photo URLs.
- The built-in editor uses admin-only publication as requested for this branch. Field-report-linked stories
  and shared version restore need separate consent and history work before activation. Browser-only drafts
  stay in their existing preview store. A paid CMS, media service or subscription was not added.

## CRM inquiry replies — December 2, 2026

- Chosen to make the required inquiry follow-up visible for every donor or partner. The queue uses each
  inquiry's first human response and the contact's current owner. Relationship status and internal notes
  do not resolve an inquiry.
- Staff reply using the mail or phone app they already use. An authorized editor or admin explicitly logs
  the response channel. The database stores the first recorder and timestamp, including when requests are retried.

## M15 shared page content — December 2, 2026

- Chosen so admins can maintain public pages without changing code. Use the existing field catalog and
  publish only saved, validated page fields from an authorized admin session.
- Keep photo uploads and story publishing in the existing preview until server-side consent, media and
  story review are ready. Calculated public results stay tied to approved field entries.

## M14 CRM record maintenance — December 2, 2026

- Keep the normalized supporter email as the intake key. Allow staff to create and update supporter
  profiles, notes, and additional contacts. Require an admin for removal and preserve inquiries through
  reversible supporter archiving. Record maintenance events with the mutation.

## R12 & R14 live cutover — December 2, 2026

- Cut over `intex.3-08.is404.net` CNAME in `dns.is404.net` from CloudFront (`di74k52b2hkpj.cloudfront.net`) to `intex-r12-production.us-west-2.elasticbeanstalk.com` after `Run 46934740390` and PR #56 (`8fd7740`) deployed cleanly to `intex-r12-production` and direct ALB HTTPS probes passed. Keep the legacy `intex-production` / `intex-postgres` / CloudFront resources intact during the rollback window, and keep staff login/inquiry intake closed pending M11/S6 gates.

## R12 reproducible Beanstalk installs — December 2, 2026

- Ship the root `package-lock.json` with the GitHub Beanstalk application bundle. The runner's `npm ci` is not a substitute for the instance's production dependency install. A fresh R12 release failed on both instances with `npm ETARGET` for `@babel/code-frame@^7.29.17` when the bundle omitted the lockfile. Keep the public DNS on the old target until a new GitHub release succeeds and the R12 HTTPS health probes pass.

## M11 invited staff email MFA — December 2, 2026

- Lot chose email codes for individual invited team accounts. Keep Cognito self-registration disabled; invitations and an explicit `staff_user.access_role` grant control CRM access. A new email identity alone grants no staff role.
- Require verified Cognito ID and access tokens to show `pwd`, `email_otp`, and `mfa` for the current sign-in, plus a matching subject and activated `EMAIL_OTP` user setting, before issuing the revocable application session. This blocks the first-sign-in token that Cognito can issue before MFA enrollment.
- Use administrator-managed password recovery for this invited pilot because Cognito cannot send recovery codes to the same email used for MFA. AWS approved SES production sending access in `us-west-2` on December 2, 2026 (case `179623341800862`). Keep production staff routes closed until recipient delivery, database mappings, HTTPS origin and end-to-end tests are complete.

## Admin workspace feedback — December 1, 2026

- Chosen to give recently submitted reports and inquiries their own review entry points. Use the existing
  staff permissions for individual review and require the complete batch to remain current for bulk approval.
- Store manual key results and date-bounded approved-report rules in PostgreSQL. Keep report photos private
  and reuse a consent-checked link when an admin turns an approved report into a preview post.
- Limit staff Website Content access to their own post drafts. Use a guided local helper for report and post
  drafts and proposed CRM notes, with existing admin approvals. Keep external model access outside this change.

## CRM inquiry context and sample records — December 1, 2026

Staff need the inquiry context captured by the public form to prepare a useful response.
Read it from the existing inquiry and lookup tables on the guarded detail endpoint. Keep
newsletter requests attached to the original inquiry and distinct from the contact’s saved
preference. Use an opt-in fixture in the disposable staff rehearsal for fictional examples;
the production startup does not load it.

## M11 local staff rehearsal — December 1, 2026

- Chosen for integration checks so Bryce can exercise staff and admin actions with server-verified roles.
  Require separate fictional accounts, random passwords and time-based authenticator keys. Keep the
  switch flow on the server through logout and fresh MFA. Bind the launcher and fixture database to loopback.
- Keep production sign-in and account lifecycle work with the Cognito rollout. The rehearsal does not
  change production authentication, deployment configuration or staff ownership.

## C2 milestone tracking — December 1, 2026

- Chosen to give SRCA an accounting trail for funded student projects. Use the S3 approval as the team link.
  Each milestone has a target date, status and separate dated progress reports and release entries.
- Editors and admins can update progress. Admins record funding releases in SBD with a reference unique within
  a milestone. Store exact amounts and recorder attribution in PostgreSQL. Keep payment processing outside C2.

## S3 university application review — December 1, 2026

- Chosen for the demo so SRCA can compare teams consistently. Project fit, feasibility, team readiness and community
  benefit are equally weighted at 1–5 points each. The total is descriptive. Admins separately approve a saved
  revision and approved scores are retained. The record captures the scorer, approver and timestamps.
- Keep the demo rubric explicit in the staff UI. Confirm the rubric with SRCA before production use. C2 can
  reference the approved application once the team reviews the schema.

## M7 business profiles and S2 university project board — December 1, 2026

- Chosen M7 so partners can assess sustainable job creation. Add the four profile fields to the existing Our Work pilot
  cards and use the Website Content draft workflow. Display an explicit pending confirmation state for unverified facts.
- Chosen S2 so SRCA can connect student teams to concrete needs. Staff draft and review. Admins publish and close
  problems. Each problem accepts one application per contact email. Keep contact data in the verified reviewer queue
  and enable public intake only after abuse controls and the staff identity handoff.
- Deferred S3 pending the client rubric. Deferred C2 until approvals can supply funded-team records.

## R12 class deployment network — December 1, 2026

- Use a separate `10.20.0.0/16` VPC for INTEX. Public ALB and app subnets span `us-west-2a`/`2b`; the database uses isolated subnets in those zones. Keep the older `10.10.0.0/16` environment and database for rollback during migration.
- Terminate visitor TLS on a two-zone ALB with the issued class-hostname certificate and redirect HTTP to HTTPS at port 80. Point the class CNAME directly to the new Beanstalk environment after database and app verification. This removes the interim CloudFront-to-origin HTTP hop. The instructor-owned class hostname remains a temporary course address, not SRCA's final domain.
- Do not turn on staff login, inquiry intake, or private data routes as part of the network cutover. They retain their separate acceptance and authorization gates.

## S6 shared inquiry rate limit — December 1, 2026

- Require a PostgreSQL-backed limiter whenever public inquiry intake is enabled. Use one global sliding-window bucket and one normalized-email bucket, with transactional decisions shared across app instances. Provisional defaults are 60 global and 5 per contact per minute; adjust only after traffic and abuse testing.
- Store only HMAC digests and timestamps. Use the same protected random key on every instance, purge expired attempts, return 429 with `Retry-After` for a burst, and fail closed with 503 when the store is unavailable. Do not trust client-supplied proxy/IP headers in the current origin configuration. Production intake stays disabled until migrations and the full integration are reviewed.

## M25 audit record preparation — December 1, 2026

- Use a minimal server-side audit event shape with timestamp, request ID, verified actor ID, admin/field surface, action token, target type/ID and allowed/denied outcome. Omit arbitrary request data and keep anonymous denied attempts without an invented actor.
- This builder is a handoff for Bryce's edit/export/review routes and Jacob's field mutations. Durable storage, action names, retention, failure policy and route integration remain to be agreed before staff APIs open.

## S14 build/configure/buy proposal — December 1, 2026

- Propose a focused CRM and site manager in the existing PERN/PostgreSQL application and Amazon SES for transactional email. The [three-way comparison](docs/BUILD_CONFIGURE_BUY.md) records alternatives, vendor list prices, maintenance/fit tradeoffs, and the assumptions behind the recommendation. This is a proposal pending Bryce's workflow/schema review and SRCA's budget/account/domain decisions, not a provider purchase or a completed integration.
- Keep S14, M24 and C10/S7 gates distinct: no SRCA budget or sender domain is confirmed, and the current AWS/course-account spend is not an INTEX-only operating estimate. Reprice all options and record the team's final choice before provider commitment.

## M11 staff access boundary preparation — December 1, 2026

- Add a deny-by-default server-side role helper without opening admin or field routes. Only a future trusted session/MFA adapter may attach a verified staff principal. The [M11 contract](docs/STAFF_ACCESS_CONTRACT.md) proposes an initial admin/editor/viewer matrix and records unresolved field rights, staff schema, identity-provider and transport decisions. This is not a claim that login or MFA works.

## M16 browser preview version history — December 1, 2026

- Record saved page edits, homepage post actions and restores as versions of the full browser preview. Let admins preview a historical version and confirm before restoring it. Keep the previous current version so a restore can be undone.
- Retain up to 20 versions subject to browser storage limits. Scrub withdrawn stories and copies of withdrawn photos from retained versions so restoring cannot republish them. A shared audit trail and authenticated public publication are still future work.

## Public page editor — December 1, 2026

- Use one source for editorial defaults and reuse the public page layout in the browser preview. Group editable fields under the real Home, About, Our Work, and Contact sections. Put business profiles under Our Work and shared identity in its own group.
- Keep admin preview values local until authenticated publication is available. Impact figures and map locations stay tied to approved reports. Let admins preview multiple photos and posts with consent recorded before they appear in the sample.

## Admin styling — December 1, 2026

- Use the public homepage's existing brand tokens and logo for the staff preview, including its font fallback stacks. Keep the workspace navigation and editing controls in the admin area.

## Browser-only admin release preview — December 1, 2026

- Use the existing `/admin` sample page for hands-on evaluation of M15. An explicitly labeled role selector demonstrates the editor and admin workflows. Sample edits stay in the browser.
- Keep staff login, real publication and private APIs gated on the team's production authentication and data contracts. The preview adds no AWS setup or dependencies.

## Simplified pull request flow — December 1, 2026

- Lot selected one required CI `check` followed by GitHub native auto-merge for routine feature PRs. An author or agent inspects the diff and enables auto-merge (squash) on each eligible PR. Native auto-merge remains opt-in; no custom privileged merge bot or mandatory Codex review is needed.
- Keep branch protection requiring PRs, current-base `check`, and admin enforcement. Retire `Codex AI review` as a required status and remove the duplicate trusted PR workflow and sandbox test/build repetition. A main-branch merge still triggers the existing AWS deployment workflow. Codex reviews are selective and do not replace course teammate-review evidence.
- The original protected-path exception for workflows, scripts, dependencies, and Vite configuration was superseded by the December 2 team merge decision below.

## Public site release boundary — December 1, 2026

- Release the public page foundation incrementally while keeping unapproved impact figures off every public page. `/api/public/overview` must explicitly report published, approved results before the UI displays numbers; otherwise show an unavailable state.
- Keep the contact page visible but disable submission while `/api/inquiries` has no persistent backend. Do not acknowledge a mock submission as received.
- Use the current class hostname for the sitemap. Omit a single static canonical URL because the site has multiple routes; revisit route-specific canonical tags when the final domain is established.

## M6 map shell — November 30, 2026

- Add a lightweight, interactive Leaflet map with OpenStreetMap tiles and visible attribution. Keep the public API empty until the approved-data schema, safe location rules, and consent/withdrawal flow are agreed and implemented. Test fixtures stay in tests, not the live map.
- Treat the response field names in `docs/PUBLIC_MAP_CONTRACT.md` as a proposed interface for Bryce, Jacob and Matthew to review. Client filtering provides defense in depth; server-side approval, consent and location projection are mandatory before real records are returned.

## S7 notification preparation — November 30, 2026

- Prepare deterministic acknowledgment and assigned-staff alert templates with no private inquiry details. Do not connect transport before inquiry persistence, assignment, durable delivery status and authenticated domain sender are in place.
- Message keys identify intended notifications but do not claim exactly-once provider delivery. Retain the inquiry when mail fails and verify retries through a durable outbox/provider contract.

## S6 inquiry identity preparation — November 30, 2026

- Prepare contact email normalization and separate retry-key validation before the M12 form and M13/M14 database contract are finalized. Preserve one contact to many inquiries; a retry key applies to one submission only. Do not fold provider-specific aliases.
- A rate decision helper is only preparation. Production enforcement requires an atomic shared store across load-balanced instances and a reviewed HTTP contract. No live inquiry endpoint or persistence is opened by this branch.

## Interim class HTTPS route — November 30, 2026

- Use the instructor's `intex.3-08.is404.net` namespace for the course demo, subject to confirming instructor permission for INTEX use. Keep SRCA-owned domain and sender identity as separate handoff decisions.
- Reuse existing CloudFront distribution `E36N4NED0GV3EY` as the public HTTPS front door. Attach an exact-hostname ACM certificate in `us-east-1`, keep viewer HTTP-to-HTTPS redirection, and point the class CNAME to the distribution. This provides a working public address without changing the GitHub-to-Beanstalk deployment target.
- CloudFront currently contacts the Beanstalk origin over HTTP. The `us-west-2` ACM certificate is reserved for a future ALB. Migrate the app and database to a non-overlapping VPC with a two-AZ load-balanced Beanstalk environment, then configure origin HTTPS and the course handoff evidence. Do not count the CloudFront cutover as R12 completion.

## AI merge policy — November 30, 2026

- Lot replaced routine teammate approval with a clean, commit-specific Codex review and passing current-base CI, followed by automatic squash merge and normal application deployment. Prior teammate-review guidance is superseded for operational merging; course evidence requirements remain separately tracked.
- The privileged merge workflow uses only default-branch code, verifies the Codex app identity/structured result and exact head, excludes forks/non-writer authors/drafts, and dispatches deployment explicitly because a GITHUB_TOKEN merge does not trigger push workflows. A separate trusted-main workflow runs fixed checks with a read-only token and reports through an isolated status-write job, so a PR cannot weaken its own merge gate by editing deploy.yml. No new AI credential or IAM change is introduced.
- Missing/stale/failed AI results or CI block merging; findings require changes and re-review. Protect main with both checks and no human approval count. Dated planning references do not override this operational policy.

## Shared agent guidance — November 30, 2026

- Repository AGENTS.md is the team's durable agent entry point, with docs/TEAM_START.md for startup/access verification and docs/SOURCE_INDEX.md for authoritative source routing. External permissions remain specific to each teammate/session.
- Keep original requirements/course materials in their authorized locations. Link sources rather than duplicating restricted material into GitHub. Live Trello controls assignments; task-specific ownership can differ from area ownership or stale description text.
- Lot's workflow/dependency references are dated planning snapshots. Refresh their assignment/status assumptions before implementation; do not treat proposed order or optional AI features as a scope commitment.

## Existing architecture decisions

M11 login-start limit (December 1, 2026): Bound anonymous OAuth state creation with one shared PostgreSQL sliding-window limit (30 starts per minute by default), serialized by an advisory transaction lock. The route denies bursts and fails closed when its store is unavailable. No untrusted forwarded client IP is used for a per-IP grant decision. The limiter is required whenever the optional staff login router is mounted.

M11 opt-in app wiring (December 1, 2026): Test the complete login, session, CSRF and role flow through `createApp({ staffAuth })`. When supplied, the common database-backed verifier overrides separate mock verifiers for CRM and field review. The production `createApp()` call remains without `staffAuth`, so no staff route opens as a side effect of merging this integration slice.

M11 Cognito setup (December 1, 2026): Lot approved creating an Essentials user pool in `us-west-2` with invitation-only staff, required TOTP MFA, a public code/PKCE app client, managed login and no users. The server must verify both JWTs and explicit TOTP enrollment before issuing a revocable, database-mapped session. The OAuth callback and staff routes stay unmounted until the full HTTPS origin and end-to-end acceptance are verified. See `docs/COGNITO_STAFF_SETUP.md` for observed IDs and settings.

M11 session endpoints (December 1, 2026): A future authenticated same-origin staff router returns the current database role and CSRF token and revokes the opaque session on logout. It remains unmounted until Cognito verification, MFA, secure origin HTTPS and deployment configuration are complete.

M11 CSRF preparation (December 1, 2026): Cookie-authenticated staff writes require an exact HTTPS `Origin` and a session-bound HMAC token in `X-CSRF-Token`. Without both server configuration values, writes remain closed. A same-origin session endpoint must deliver the token after real login; no staff route is activated by this change.

M11 session preparation (December 1, 2026): Use random opaque staff session tokens in a `Secure`, `HttpOnly`, `SameSite=Strict`, `__Host-` cookie. Store only token hashes with an eight-hour absolute expiry and explicit revocation in PostgreSQL. Issue only after trusted identity and MFA verification and only for a mapped staff subject with an application role. Deny cookie-authenticated writes until CSRF protection is complete. This is preparation for, not activation of, staff login.

M11 role mapping preparation (December 1, 2026): The shared IS 402 SQL uses `staff_user.staff_role` for job titles, so a separate nullable `access_role` is required for admin/editor/viewer permissions. Unassigned staff have no application access. A trusted, MFA-complete identity subject must be mapped to that current database role on every request. Cognito user pool with required MFA and a server-managed session is the proposed provider design; no provider resource or production login is activated by this slice.

- Team repository: `BYUISJC-team-308/INTEX`.
- Team areas: Matthew owns public-facing work, Bryce owns admin, Jacob owns the mobile field app, and Lot owns shared backend and integration. Trello card ownership remains the specific task assignment.
- JavaScript, React + Vite, Express, PostgreSQL on separate Amazon RDS, one Elastic Beanstalk Node.js environment in us-west-2.
- GitHub Actions checks pull requests; reviewed merges into `main` deploy to AWS through OIDC.
- The released INTEX brief defines three connected product areas. Keep them under one React and Express deployment: `/`, `/admin`, and `/field`.
- Keep the public overview empty until metrics can be calculated from approved field entries. Do not put demonstration numbers on the public site as real impact.
- Staff and field API routes return a closed response until authenticated staff sessions, MFA, roles, and audit logging are implemented. Do not add a fake login or unprotected write endpoint.
- The normalized PostgreSQL schema and migrations will follow the IS 402 workbook and ERD; this foundation does not preempt that design.
- PR #4 merged the three application areas into main. Everyone deploys through a reviewed PR into main and the shared GitHub Actions OIDC role; individual AWS credentials are not required for routine app deployment.
- A generated project map tracks feature folders, API modules, team commands, and deployment workflows. CI rejects a stale map and requires DECISIONS.md and STATUS.md in a PR that changes architecture or deployment files. Written decisions still require human review.
- The deployment workflow checks whether an application version already exists before creating it, so a retry of the same commit can continue to the environment update. It waits for the environment update, confirms the deployed commit, and probes app health before reporting success.
- The GitHub deployment role's trust remains restricted to this repository's `main` branch. Its permissions cover the INTeX application, environment, Elastic Beanstalk bucket and environment object prefix, CloudFormation stack reads, and Auto Scaling group reads needed by Beanstalk. No personal AWS credentials are needed for routine feature deployment.

AI merge trust boundary: changes or renames in `.github/`, `scripts/`, dependency manifests/lockfile, and the Vite configuration require separate Lot approval and manual reviewed merging. This prevents routine PRs from replacing the next privileged deployment or merge definition.
- The production Elastic Beanstalk environment uses `intex-eb-service-role` as its operations role. Elastic Beanstalk uses that role for downstream deployment steps; the GitHub OIDC role starts releases only from this repository's `main` branch.

Live AI-merge verification observed that the pull_request_target workflow run API reports the PR head SHA. Trusted CI evidence now names both the tested head and base in its immutable artifact instead of assuming run.head_sha identifies the base. Regression checks use the observed GitHub payload and reject evidence for a different base.

## Public four-page foundation — December 1, 2026

- Public routes (`/`, `/about`, `/our-work`, `/contact`) are handled inside `client/features/public/PublicApp.jsx` with a dedicated branded Solomon Rise & Care Association header and footer, while `/admin` and `/field` remain on the shared internal staff shell in `client/App.jsx`.
- The initial static headline metrics were removed before release because they had not passed the approved-report boundary. `GET /api/public/overview` remains in its `awaiting_approved_reports` empty state until approved PostgreSQL field-report aggregation is connected.
- Contact inquiries have a 14-field snake_case form foundation for future `POST /api/inquiries` integration. The form stays unavailable to visitors until the Express/PostgreSQL endpoint persists submissions.

## M22 field review and S8 consent scope — December 1, 2026

- Use an admin decision to move a pending field entry to approved or rejected. Save the verified reviewer subject
  in the same transaction. Staff can read the queue and its pending count.
- Keep the first public output to a count of approved visits. A missing, denied, or withdrawn photo consent
  suppresses that report. Private notes, exact GPS, and media never enter the overview response.
- Keep one consent per person per entry-wide or photo scope. PostgreSQL 15+ treats NULL photo IDs as the same
  entry-wide scope in the unique constraint. The composite foreign key still limits a photo to its own entry.

## M13 contact matching and inquiry persistence — December 1, 2026

- Use a unique normalized email for the supporter and a separate retry key for each submission. Store the
  inquiry and its relationships in one PostgreSQL transaction. Repeat submissions leave the existing profile
  and newsletter preference in place. Newsletter interest is recorded on the inquiry for later follow-up.
- In the Contact form, collect organization and role separately so inquiry affiliation can use the normalized
  organization relationship. The CRM displays the latest inquiry and inquiry count behind the staff guard.
- Keep the production form and CRM read route gated until the database migration, shared abuse controls, and
  verified staff sessions are ready. Email delivery, CRM editing, and export remain separate work.

## M22 report management and M19 handoff — December 1, 2026

- Use the shared field schema, with normalized pillar links for multi-category reports. Retain existing project
  pillar and GPS values for mobile records. Admin form addresses use a city catalog and server-assigned coordinates.
- Editors may submit pending reports from the staff workspace. Admin changes create a pending revision, and
  approval requires the current revision. Removing a report retains the underlying audit and consent records
  while immediately excluding it from staff lists and public aggregates.
- Show photo IDs and stored consent in the staff workspace. Keep evidence upload and offline transport with
  Jacob's field app work. Production still depends on verified staff sessions, identity mapping and migration review.

## M22/M6 public impact pins — December 1, 2026

- Group current, approved and consent-eligible activity reports by recognized town. Use the city catalog for
  coordinates. Exclude reports without a selected town and keep stored GPS, notes, names and photos private.
- Store optional public copy on the approval revision so an edit removes the earlier copy pending a fresh review.
  A type label covers approved entries without public copy. Stories require an active report-level consent record.
- Support hover summaries and a town list for touch and keyboard users. Enable public data through the
  configured database after the migrations and the staff sign-in handoff are reviewed.

## CRM follow-up, consent, and verified results — December 1, 2026

- Store the CRM owner and status on the relationship, with an expected revision on updates. Notes use the
  verified staff-to-database mapping. Additional contacts and inquiry history remain separate records.
- Use the same filters for the CRM list and admin CSV. Log completed export attempts before releasing the file,
  and neutralize spreadsheet formulas. Keep notes and inquiry bodies out of the export.
- Use the fifth weekday after submission in Solomon Islands time, at the same local clock time, as the
  rehearsal response deadline. A first human response clears the flag and is preserved on retries.
- Record field consent only on pending reports. Withdrawal excludes the associated report from public results.
  Use the same approval and consent rules across the map and pillar pages, and keep staff counts private.
# M20 Android report intake

Keep Android bearer authentication separate from the browser cookie flow. Reuse the database staff role adapter and require Cognito's MFA enrollment check before report submission. Store the report and the audit in one transaction, using the device ID to deduplicate retries. Keep received reports in a private inbox until the team agrees on how they enter the shared review catalog.
# Staff invitation decision — December 2, 2026

Lot requested that only an existing admin may approve a new staff or admin account. Keep Cognito self-registration disabled. Use the existing Cognito pool and server-verified staff session: an admin invitation creates a user, activates preferred email MFA, adds the field group, and grants `editor` or `admin` in PostgreSQL. The runtime flag and initial scoped IAM policy were activated with Lot's approval on December 2. The first invited staff account reached the workspace after its missing email MFA setting was repaired; Lot then approved adding `AdminSetUserMFAPreference` on the same pool for future invitations. See [staff invitations](docs/STAFF_INVITATIONS.md).

## Temporary reviewer sign-in — December 3, 2026

- Do not weaken Cognito, issue a staff session, or create an MFA exception for presentation access.
- Replace the unprompted `/demo` route with a username/password form at `/review`. The reviewer session is browser-tab scoped and exposes every staff section through fictional preview components; Website Content changes stay in that browser, while protected production APIs and records remain inaccessible.
- Redirect the removed `/demo` URL to `/review`, close reviewer access automatically after December 5, 2026 at 11:59 p.m. MST, and mark `/review` `noindex, nofollow` in both HTML metadata and HTTP headers.

## University project fallback slugs — December 3, 2026

- When an open university project has no stored slug, the public list exposes the stable fallback `problem-<integer id>`.
- Public project reads and applications must resolve that same fallback to the underlying PostgreSQL integer key. Reject zero, nonnumeric, and out-of-range values before the database cast.

## Team merge permissions — December 2, 2026

- Any teammate with repository write access may merge a ready PR or enable squash auto-merge, including workflow, script, dependency, and deployment changes. No separate Lot approval or mandatory AI review is needed.
- Retain the GitHub required up-to-date `check` job and PR history for course evidence. AWS access remains separately controlled; record cost and security impact for new resources or IAM changes.

## Private Field Notes review photos

Field Notes retains originals on the submitting device and sends a bounded review copy per consented photo. PostgreSQL keys each private copy by report ID and photo position. The mobile receipt returns received positions on replay so an interrupted sync can resume. Only admins can retrieve image bytes for review. Capture consent and publication consent remain separate.
