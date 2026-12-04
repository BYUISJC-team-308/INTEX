# INTEX Presentation Q&A Prep Sheet (20 Likely Judge Questions)

> **Team rule from the brief:** Every team member must be able to explain **any** part of the system—public site, admin portal, field app, database, AWS infrastructure, security, and costs—not only the parts they personally built.

---

## Presenter Assignment Matrix

| Q# | Topic | Primary Responder (`[TEAM TO FILL]`) | Backup Responder (`[TEAM TO FILL]`) |
| --- | --- | --- | --- |
| Q1 | Why we changed specific client requirements | `[TEAM TO FILL]` | `[TEAM TO FILL]` |
| Q2 | How public results stay trustworthy | `[TEAM TO FILL]` | `[TEAM TO FILL]` |
| Q3 | Offline sync, deduplication, and conflict handling | `[TEAM TO FILL]` | `[TEAM TO FILL]` |
| Q4 | What happens when the AI service is down (and AI status) | `[TEAM TO FILL]` | `[TEAM TO FILL]` |
| Q5 | What stops a viewer from editing or exporting data | `[TEAM TO FILL]` | `[TEAM TO FILL]` |
| Q6 | How consent and consent withdrawal work | `[TEAM TO FILL]` | `[TEAM TO FILL]` |
| Q7 | Monthly operating cost and who pays / owns accounts | `[TEAM TO FILL]` | `[TEAM TO FILL]` |
| Q8 | How to restore PostgreSQL from a backup | `[TEAM TO FILL]` | `[TEAM TO FILL]` |
| Q9 | How SR&C staff add a new business or university project | `[TEAM TO FILL]` | `[TEAM TO FILL]` |
| Q10 | Why Elastic Beanstalk and PostgreSQL (build vs. buy) | `[TEAM TO FILL]` | `[TEAM TO FILL]` |
| Q11 | Database roles and grants (`intexadmin` vs. `intex_app`) | `[TEAM TO FILL]` | `[TEAM TO FILL]` |
| Q12 | How the site handles slow 3G and the 1 MB page budget | `[TEAM TO FILL]` | `[TEAM TO FILL]` |
| Q13 | What is unfinished or waiting on SR&C, and why | `[TEAM TO FILL]` | `[TEAM TO FILL]` |
| Q14 | How we handled donations (SR&C cannot solicit online) | `[TEAM TO FILL]` | `[TEAM TO FILL]` |
| Q15 | What we would do with one more week | `[TEAM TO FILL]` | `[TEAM TO FILL]` |
| Q16 | How we tested AI accuracy on 30 inquiries | `[TEAM TO FILL]` | `[TEAM TO FILL]` |
| Q17 | What the single biggest risk is right now | `[TEAM TO FILL]` | `[TEAM TO FILL]` |
| Q18 | How a new developer would extend or maintain the system | `[TEAM TO FILL]` | `[TEAM TO FILL]` |
| Q19 | Email authentication (SPF, DKIM, DMARC) and domain status | `[TEAM TO FILL]` | `[TEAM TO FILL]` |
| Q20 | How we used AI while building and verified our code | `[TEAM TO FILL]` | `[TEAM TO FILL]` |

---

## 20 Likely Judge Questions & Repo-Grounded Answers

### 1. Why did you change specific requirements from what SR&C asked for?
We worked backward from SR&C's underlying goals rather than building a literal wishlist that would hurt trust or usability. For example, we replaced typed impact claims with approved-field-report projections, replaced online donation prompts with an inquiry-form conversation (since SR&C may not solicit donations), kept background video progressive and disabled on slow connections, and hid empty sections instead of showing "coming soon" placeholders. Every deviation is recorded with rationale in the repository so SR&C can revisit it anytime.
- **Evidence:** `DECISIONS.md`, `PLACEHOLDERS.md`, `client/features/public/useHeroVideo.js`

### 2. How do public numbers and map pins stay trustworthy?
Public metrics (`/api/public/overview`) and impact map pins (`/api/public/map`) query only field reports whose current review status is `approved`, whose consent is active, and whose coordinates are mapped to town-level catalog centers—never raw GPS or private notes. When no approved field reports exist for a baseline metric, dated SR&C program figures carry an explicit `"As of November 2026"` label rather than posing as live field entries. If a report lacks its own consented photo on the map, any fallback image is clearly badged **Illustrative** and kept out of the API.
- **Evidence:** `docs/PUBLIC_MAP_CONTRACT.md`, `server/lib/public-field-reports.js`, `STATUS.md`

### 3. How does offline sync prevent duplicates and handle edit conflicts?
Every offline field entry created in the Expo Android SQLite store gets a unique client report ID. When the phone reconnects, `POST /api/field/reports` deduplicates retries on that ID so flaky 3G networks cannot create duplicate reports; we verified 10 synthetic reports with photos replayed end to end with exactly 10 receipts saved. For concurrent edits (`S11`), conflicting payloads or stale revisions return `409 report_id_conflict` and route to an Admin side-by-side **Offline edit conflicts** queue (`mobile_field_report_conflict`) where an admin chooses `keep_existing` or `use_incoming` with an audit event.
- **Evidence:** `STATUS.md`, `DECISIONS.md`, `db/migrations/037_mobile_report_conflicts.sql`, `db/migrations/038_mobile_report_revisions.sql`

### 4. What happens if the AI service goes down—and what is actually live today?
Our Bedrock integration (`server/lib/ai-provider.js`, `server/routes/ai.js`) enforces an 8-second timeout and classifies timeouts, `429` throttling, `503` outages, and malformed JSON into `503 { manualFallback: true }` without mutating any CRM or draft rows—so manual workflows keep running untouched. Importantly, we want to be transparent: although we built and tested the Bedrock triage, draft-reply, and donor-update pipeline with strict PII sanitization and human approval locks, the team later removed the AI panel from production CRM sessions so staff work directly in the simplified CRM while keeping the tested code and schema in the repo.
- **Evidence:** `docs/AI_SERVICE_AND_APPROVAL_DRAFT.md`, `DECISIONS.md` ("CRM inquiry workspace"), `server/routes/ai.test.js`

### 5. What stops a `viewer` (or an anonymous user) from editing or exporting data?
Access control is enforced strictly on the Express server, never just by hiding UI buttons. Every `/api/admin/*` route verifies the `__Host-intex_staff` opaque session cookie (stored as a SHA-256 hash in PostgreSQL, issued only after Cognito password + Email-OTP MFA), looks up `staff_user.access_role` on every request, requires `X-CSRF-Token` plus an exact HTTPS `Origin` on writes, and calls `requireStaffRoles(...)`. Anonymous requests fail with `401`, viewers receive `403` on writes and CSV exports, and forged client role headers are ignored and tested.
- **Evidence:** `docs/SECURITY_THREAT_MODEL.md`, `docs/STAFF_ACCESS_CONTRACT.md`, `server/lib/staff-session.js`, `server/routes/crm.test.js`

### 6. How do consent tracking and consent withdrawal work—especially for children?
Every public form requires explicit contact consent, and field reports track report-level consent and per-person/photo consent separately in PostgreSQL (`entry_person_consent`), with a database `CHECK` constraint blocking minor consent without a guardian name. The central photo registry (`server/lib/photo-library.js`) and editorial upload flow (`035_named_website_page_drafts.sql`) block publishing any photo with `pending` or `withdrawn` consent. When staff withdraw consent, the photo or story is scrubbed from public responses, active drafts, and version history immediately.
- **Evidence:** `server/lib/photo-library.js`, `db/bootstrap/create.sql`, `client/features/admin/contentPreviewStore.test.js`, `docs/RUNBOOK.md`

### 7. What does the system cost each month, and who owns the accounts?
Because SR&C has not yet set a monthly budget or registered its own domain, we track real AWS cost drivers rather than inventing a quote: November 2026 Cost Explorer showed **$25.99** account-wide across the shared student account (which also runs CougarCalc), and our R12 topology runs two `t3.micro` EC2 instances behind an ALB plus Multi-AZ `db.t4g.micro` RDS, Secrets Manager, Cognito Essentials, and SES ($0.16/1,000 recipients; Bedrock ~$0.08/month at 1,000 requests if enabled). `[TEAM TO FILL: Final isolated SR&C monthly low–high cost range from Lot's R16 cost estimate]`. Currently Lot owns the AWS account and the class hostname `intex.3-08.is404.net` is instructor-owned, so SR&C will need its own AWS account and domain for production handoff.
- **Evidence:** `docs/COSTS_AND_OWNERSHIP.md`, `docs/BUILD_CONFIGURE_BUY.md`, `docs/DOMAIN_AND_IS404_PLAN.md`

### 8. How do you restore the database from a backup, and have you tested it?
`intex-postgres-r12` runs automated daily RDS backups with 7-day retention (`13:29–13:59 UTC`). On December 2, we executed an isolated restore (`S15`, PR #72) from snapshot `intex-r12-s15-verify-20261202` into a temporary private RDS instance (`intex-postgres-r12-s15-test`) inside `intex-r12-vpc`, verified all 39 tables, all 39 `intex_app` grants, 3 pillars, and 5 support types matched, and then deleted the temporary instance. The exact four-step restore CLI procedure is documented in the runbook.
- **Evidence:** `docs/RUNBOOK.md` (lines 53–59), `docs/R16_INFRASTRUCTURE_HANDOFF_DRAFT.md` (line 42)

### 9. How would SR&C staff add a new business or university project without a developer?
In `/admin`, staff open the dedicated **Businesses** tab (`#businesses`) to create, edit, reorder, preview, publish/unpublish, or archive business profiles, with honest `null` defaults for unconfirmed dates, headcounts, and financials. For student projects, staff open **University** (`#university`) to create or update open problems, attach reusable 3NF **Review rubrics**, toggle whether the rubric appears publicly, score student applications, and track approved-team milestones and funding releases. Editorial page copy and photos are updated in **Website Content** (`#website-content`) with named drafts and version history.
- **Evidence:** `docs/RUNBOOK.md` (lines 87–98), `client/features/admin/BusinessesAdmin.jsx`, `client/features/admin/UniversityBoard.jsx`

### 10. Why did you build the CRM and site editor on Elastic Beanstalk + PostgreSQL instead of buying SaaS tools?
Our build-vs.-buy analysis compared HubSpot Smart CRM ($60/month list for 3 seats), Contentful ($300/month for 3 roles + $850/month for workflows), Strapi, and SuiteCRM against extending our PERN app. Building focused CRM and site-editing workflows inside our single PostgreSQL database avoids $360+/month in extra SaaS licenses before SR&C has a budget, and—more importantly—keeps the exact same approval, consent, and audit transaction boundary across field reports, inquiries, and public pages. For outbound email, we chose **configure** (Amazon SES at ~$0.32/month for 2,000 recipients) rather than running our own mail server.
- **Evidence:** `docs/BUILD_CONFIGURE_BUY.md`

### 11. What database roles exist, and what are their grants?
We separate administrative DDL from runtime application access using two PostgreSQL roles: `intexadmin` owns schema migrations (`create.sql` and migrations `001`–`038`) and is used only during controlled operator deployments, while the Elastic Beanstalk app connects as least-privilege `intex_app` using credentials fetched from AWS Secrets Manager (`intex/r12/app-db-secret-...`). `intex_app` receives DML grants (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) and identity sequence usage on application tables, with no schema-creation (`CREATE`) or superuser privileges.
- **Evidence:** `docs/R16_INFRASTRUCTURE_HANDOFF_DRAFT.md` (line 41), `db/bootstrap/README.md` (line 25)

### 12. How does the site perform on slow 3G, and did every page stay under 1 MB?
Our React bundle is lean (~128 KB gzipped JS, ~17 KB gzipped CSS), background hero video disables automatically on `Save-Data` or slow connections, and text-focused pages (`/contact`, `/privacy`, `/university-projects`, `/field/`) measure **436 KB to 953 KB** total transfer—all under 1 MB. To be completely transparent, our live measurement caught that photo-rich pages (`/`, `/about`, `/businesses`, `/updates`) currently transfer **1.06 MB to 2.62 MB** on a cold load because of the 425 KB PNG header logo, full-size JPEG photos, and OpenStreetMap map tiles; compressing `logo-color.png` to SVG/WebP and converting the Home JPEGs to responsive WebP is our top quick win to bring every page under 1 MB.
- **Evidence:** Live measurements captured `2026-12-04` (`docs/presentation/PLACEHOLDERS_CHECKLIST.md` & Appendix A5), `client/features/public/useHeroVideo.js`

### 13. What is still unfinished or waiting on SR&C, and why?
We separate real engineering gaps from client inputs still needed. **Waiting on SR&C:** an SR&C-owned domain and AWS account, a confirmed monthly budget, founder/board bios, real business launch dates and headcounts, real university problems (samples are excluded in production), replacement of the four labeled sample Updates posts, and written guardian consent records for held-back child photos. **Known engineering/handoff items:** compressing the PNG logo and Home JPEGs below 1 MB, completing end-to-end SES delivery on an SR&C-owned domain with SPF/DMARC, applying pending migrations (`034`–`038`) cleanly in production where needed, and running the real-device Android 10-report photo soak (`M23`) plus resumable S3 photo transfer (`M21`, deferred by PO scope decision).
- **Evidence:** `STATUS.md`, `PLACEHOLDERS.md`, `docs/C11_IMPROVEMENTS_AND_PRODUCT_GOAL_DRAFT.md`

### 14. How did you handle donations since SR&C cannot solicit them?
There are zero "Donate now" buttons, payment forms, or solicitation language anywhere on the site. Supporters and institutional funders follow a calm informational path that ends at the `/contact` inquiry form (`?type=donor` or `?type=funder`), where they can start a conversation with SR&C's team and optionally indicate an approximate funding scope. We also enforce that no donation asks enter public copy during our content audits.
- **Evidence:** `client/features/public/ContactPage.jsx`, `server/lib/website-fields.js`, `DECISIONS.md`

### 15. What would your team do if you had one more week?
First, we would compress the header logo (`425 KB` PNG → `<15 KB` WebP/SVG) and serve responsive WebP derivatives for the new Home photos so even Home with map tiles stays strictly under 1 MB on 3G. Second, we would complete the live-device 10-report Android photo soak (`M23`) and add resumable S3 presigned photo uploads (`M21`) for weak rural connections. Third, once SR&C acquires its domain and budget, we would cut over SES SPF/DKIM/DMARC, transfer AWS ownership to an SR&C-controlled account, and run the full staff sign-off walkthrough with an unfamiliar Honiara staff member.
- **Evidence:** `docs/C11_IMPROVEMENTS_AND_PRODUCT_GOAL_DRAFT.md`, `docs/RUNBOOK.md`, live metrics capture

### 16. How did you test AI accuracy on 30 inquiries?
We built a 30-case synthetic, wholly PII-free evaluation set (`docs/ai-evaluation/cases.json`, SHA-256 logged) and ran `scripts/run-c9-eval.js` against Amazon Bedrock `mistral.ministral-3-8b-instruct` in `us-west-2`, saving the machine-readable report in `docs/ai-evaluation/c9-bedrock-report.json`. Across all 30 cases (100% coverage), it scored **100% on spam detection** (30/30, 0 false positives, 0 false negatives), **93.3% on pillar classification** (28/30), **80.0% on inquiry type** (24/30), **80.0% on owner queue** (24/30), and **56.7% on value hint** (17/30)—proving why human approval before action is essential.
- **Evidence:** `docs/ai-evaluation/c9-bedrock-report.json`, `STATUS.md` (lines 197–200)

### 17. What is the biggest risk to this system after handoff?
The biggest operational risk is **ownership and governance drift**, not the application code: right now the AWS account is owned by a student, the hostname (`intex.3-08.is404.net`) is instructor-owned, SR&C has not set a monthly cost ceiling, and real sender-domain email authentication (SPF/DMARC) waits on an SR&C-owned domain. Technically, the second risk is overlapping legacy and R12 AWS resources continuing to bill if the legacy stack isn't retired after stabilization, and keeping photo consent records disciplined as new Honiara staff upload images.
- **Evidence:** `docs/COSTS_AND_OWNERSHIP.md`, `docs/DOMAIN_AND_IS404_PLAN.md`, `docs/R12_DEPLOYMENT.md`

### 18. How would a new developer pick up and extend this codebase?
A new developer clones the repo, runs `npm ci` and `npm run dev` (Node 22), and reads `docs/SOURCE_INDEX.md`, `docs/PROJECT_MAP.md` (auto-synced by `npm run docs:sync`), and `docs/RUNBOOK.md`. The PERN layout is strictly separated into `client/`, `server/routes/`, `server/lib/`, `db/migrations/`, and `field-app-expo/`, with 136+ automated unit/route tests (`npm test`) plus PostgreSQL integration suites. Every schema change is an additive numbered SQL file, and GitHub Actions (`deploy.yml`) runs `docs:check`, tests, build, and OIDC deployment to `intex-r12-production` on merge to `main`.
- **Evidence:** `docs/RUNBOOK.md`, `docs/PROJECT_MAP.md`, `AGENTS.md`

### 19. What is the exact status of email authentication (SPF, DKIM, DMARC)?
We built the durable `inquiry_notification_outbox` with exponential-backoff retries (`023`, `027`) and configured Amazon SES in `us-west-2` using temporary team sender domain `intex.lotholmstead.com` with three Easy DKIM CNAMEs verified. However, `docs/INQUIRY_NOTIFICATIONS.md` honestly notes that subdomain SPF and DMARC TXT records were not yet published on that test domain, and `intex.3-08.is404.net` cannot serve as SR&C's email identity. Full SPF, DKIM, and DMARC alignment waits for SR&C to register and control its own domain.
- **Evidence:** `docs/INQUIRY_NOTIFICATIONS.md` (lines 18–28), `docs/DOMAIN_AND_IS404_PLAN.md`

### 20. How did your team use AI to build this, and how did you verify the output?
We used Antigravity as a coding agent to scaffold features, write tests, and refine UI from our structured prompts, and Claude to draft prompts, polish copy, explore logo concepts, and troubleshoot Git workflows (`[TEAM TO FILL: verify/adjust exact tools used by every teammate]`). Our team owned all requirements, 3NF data modeling, AWS VPC/Beanstalk/RDS/Cognito architecture decisions, security reviews, and live testing—and we verified AI-assisted changes with automated unit/route tests, disposable PostgreSQL integration rehearsals, manual browser checks across mobile/desktop viewports, and live HTTPS/security-header probes.
- **Evidence:** `docs/R17_SUBMISSION_CHECKLIST_DRAFT.md`, `DECISIONS.md`, `STATUS.md`
