# INTEX Live Demo Script (9 Minutes)

**Presentation target:** 20 minutes total (11 minutes of slides + 9 minutes live demo in the middle) followed by 5 minutes of Q&A.
**Live URL:** `https://intex.3-08.is404.net/`

---

## Presenter & Driver Assignments

| Story | Time | Talking (`[TEAM TO FILL]`) | Driving (`[TEAM TO FILL]`) |
| --- | --- | --- | --- |
| Story A: A visitor | 3:00 | `[TEAM TO FILL: Presenter name]` | `[TEAM TO FILL: Driver name]` |
| Story B: SR&C staff | 4:00 | `[TEAM TO FILL: Presenter name]` | `[TEAM TO FILL: Driver name]` |
| Story C: Field worker offline | 2:00 | `[TEAM TO FILL: Presenter name]` | `[TEAM TO FILL: Driver name]` |

> **Rule for Q&A:** Every team member must be ready to explain any part of the system, not only the piece they built or drove.

---

## Pre-Demo Checklist (Complete 15 Minutes Before Presenting)

- [ ] **Wi-Fi & live site verified:** Load `https://intex.3-08.is404.net/`, `/api/health` (`{"status":"ok"}`), and `/api/db-health` (`{"status":"ok"}`).
- [ ] **Accounts & MFA device ready:** Have the invited Cognito staff account email inbox open on a secondary device (off-screen) for Email-OTP MFA, plus a second browser profile ready for a `viewer` or `editor` role check if demonstrating role boundaries.
- [ ] **Android phone ready (Story C):** Expo Field Notes preview APK installed, signed in, and phone screen mirrored (or backup screenshots/video queued in Appendix A6). Keep airplane mode toggle one swipe away.
- [ ] **Test data clearly labeled:** Use only fictional `example.test` emails (e.g., `demo.visitor@example.test`) and clearly labeled test descriptions (`"INTEX Live Demo — Test Entry"`). Never expose real beneficiary data or personal emails on screen.
- [ ] **Browser setup:** Clean Chrome profile (no personal bookmarks, tabs, or extensions visible); zoom set to `110%` on desktop (`1440px` window) and `390px` device toolbar ready in DevTools; Do Not Disturb / OS notifications turned OFF.
- [ ] **Tabs pre-opened (in order):**
  1. `https://intex.3-08.is404.net/` (phone width `390px` for Step A1)
  2. `https://intex.3-08.is404.net/about`
  3. `https://intex.3-08.is404.net/businesses`
  4. `https://intex.3-08.is404.net/university-projects`
  5. `https://intex.3-08.is404.net/admin` (signed-out welcome screen ready for MFA sign-in)
- [ ] **Backup ready:** `INTEX_Presentation.pdf` open locally and Appendix A6 screenshots queued in Google Slides in case venue Wi-Fi drops.

---

## Minute-by-Minute Live Demo Script

### Story A: A Visitor (~3:00)

| Time & Step | What to click | What to say (1–2 plain sentences) | Client problem / brief requirement proven | Backup slide |
| --- | --- | --- | --- | --- |
| **0:00–0:40** A1. Home on phone width | Open Tab 1 (`/` at `390px` phone width). Scroll past the hero, locked intro, program totals, and impact map. | "Here is the public site on a phone screen—how most people in Honiara will see it. Every headline number carries an as-of date and source, and map pins come from approved staff reports at town-center level rather than typed guesses or raw GPS." | Mobile-first design; public numbers grounded in approved/dated data; community-level map privacy (`M6`, `PUBLIC_MAP_CONTRACT.md`). | Appendix A6-1 |
| **0:40–1:15** A2. About, Updates, & Accountability | Open Tab 2 (`/about`). Scroll past the three pillars (`Education`, `Clean water & shelter`, `Job creation`) and Recent Updates, then click **Accountability** in the footer. | "The writing is plain and direct, with zero 'coming soon' filler—sections without real content stay hidden until staff fill them in. On Accountability, visitors can read SR&C's real three-page Company Profile while we state honestly which governance documents have not been supplied yet." | Plain editorial tone; hidden-when-empty optional sections; honest transparency (`STATUS.md`, `AccountabilityPage.jsx`). | Appendix A6-2 |
| **1:15–1:50** A3. Businesses & University Projects | Open Tab 3 (`/businesses`), click one pilot profile, then switch to Tab 4 (`/university-projects`) and click an open problem to show **Apply for this project**. | "Local job creation pilots each have a status track showing where they really stand without invented financials. University teams can browse real local problems with Honiara operating constraints and apply directly online." | Five visitor personas (partners & universities); honest pilot progress tracking; student intake (`BusinessesPage.jsx`, `UniversityBoardPages.jsx`). | Appendix A6-3 |
| **1:50–2:30** A4. Contact form & consent | Click **Get in contact** in the bottom green band on University Projects (showing `?type=university` preselected). Fill synthetic test values (`demo.visitor@example.test`), point to the privacy policy link inside the consent checkbox, and submit. | "Because SR&C does not solicit online donations, every supporter path leads into a conversation here. The form preselects the visitor's context, enforces privacy consent and server-side rate limiting, and prevents duplicate inquiries on network retries." | No donation asks; privacy & consent on every form; idempotency & abuse protection (`S6`, `ContactPage.jsx`). | Appendix A6-4 |
| **2:30–3:00** A5. Slow-3G network check | Open Chrome DevTools → Network tab, enable **Slow 3G** and **Disable cache**, reload `/contact` or `/privacy` (and note `/field/` at ~436 KB). | "We built the site with no dependence on background video—our hero video loader automatically turns off on slow connections and Data Saver. Lighter text pages stay under 1 MB, and we will show our exact measured page weights—including where large photos on Home still need compression—in a moment." | Designing for Solomon Islands connectivity; honest engineering measurement (`useHeroVideo.js`, Slide 7). | Appendix A6-5 |

### Story B: SR&C Staff (~4:00)

| Time & Step | What to click | What to say (1–2 plain sentences) | Client problem / brief requirement proven | Backup slide |
| --- | --- | --- | --- | --- |
| **3:00–3:45** B1. Sign in with MFA | Open Tab 5 (`/admin`). Click **Sign in with your email**, enter the invited staff email/password in Cognito Managed Login, and enter the 6-digit Email-OTP code. | "Staff access is separate from the public site and hidden from search engines. Every staff sign-in requires Amazon Cognito password plus Email-OTP MFA, issuing an `HttpOnly`, `Secure`, `SameSite=Strict` cookie mapped to a server-verified role." | MFA, secure cookies, server-side role checks, IS 403 login & meaningful post-login overview metrics (`M11`, `STAFF_ACCESS_CONTRACT.md`). | Appendix A6-6 |
| **3:45–4:45** B2. CRM inquiry workflow | Click **CRM** (`#crm`), open the synthetic test inquiry submitted in Story A. Assign an owner, change status, save an internal note, and click **Log response**. | "The inquiry from two minutes ago is already in our PostgreSQL CRM, matched by normalized email so repeat messages stay under one contact history. Staff assign ownership, track overdue follow-ups, and log replies; we also built and tested Bedrock AI triage and reply drafts behind human approval, though the team turned the CRM AI panel off for production simplicity." | Built-in PERN CRM; one contact history; honest disclosure of AI runtime status (`M13`, `M14`, `DECISIONS.md`). | Appendix A6-7 |
| **4:45–5:55** B3. Website Content editor, drafts, & version history | Click **Website Content** (`#website-content`), edit a small headline or subtitle on a test draft, click **Save draft**, open **Page drafts** to show side-by-side comparison, click **Approve selected** (Admin), refresh the public page, then open **Version history** to show one-click rollback. | "SR&C staff never need a developer to update text or swap approved photos. Editors can draft changes privately, admins review a diff before publishing, and every publication is versioned so mistakes roll back in one click; viewers stay read-only and cannot edit or export." | Three roles (`admin`, `editor`, `viewer`); draft/review/publish workflow; version history & rollback (`M15`, `M16`, `029`/`035`). | Appendix A6-8 |
| **5:55–6:40** B4. Updates & photo consent gate | Click **Updates** (`#updates`). Open a draft update (text-only vs. with photo) and point to the photo library warning on any pending child photo and the required alt-text check before Publish. | "Staff can post short updates with or without photos. The system refuses to publish any photo that is missing alt text or lacks recorded consent—especially guardian consent for children—and withdrawing consent removes a photo immediately." | Updates publishing, accessibility alt-text enforcement, consent & withdrawal gate (`A7`, `photo-library.js`). | Appendix A6-8 |
| **6:40–7:00** B5. Audit log proof | Point out the recorded audit action in Admin history (or show the sanitized `staff_audit_event` output from our verification evidence). | "Every CRM edit, export, approval, and website publish writes a sanitized `staff_audit_event` inside the same database transaction—so an action cannot succeed without leaving an audit trail, and no raw passwords or inquiry text enter the log." | Transactional audit logging without PII leakage (`M25`, `SECURITY_THREAT_MODEL.md`). | Appendix A6-7 |

### Story C: Field Worker With No Signal (~2:00)

| Time & Step | What to click | What to say (1–2 plain sentences) | Client problem / brief requirement proven | Backup slide |
| --- | --- | --- | --- | --- |
| **7:00–7:45** C1. Offline capture in airplane mode | Show the Android Field Notes app with **Airplane Mode ON** (or `/field/` Android download page + mirrored phone). Create a clearly labeled test entry with a photo, consent confirmation, and GPS/town selection; tap **Save**. | "In rural Solomon Islands villages, field staff often have no mobile signal at all. Our Expo Android app writes the visit, consent confirmation, and photo straight into local SQLite storage with a unique client report ID." | Offline-first Android app for low-cost phones; capture consent & local persistence (`M18`, `M20`). | Appendix A6-9 |
| **7:45–8:20** C2. Reconnect & idempotent sync | Turn **Airplane Mode OFF** and tap **Sync** (showing the queued report upload once without duplicating on retry). | "When the phone regains signal, it syncs automatically over HTTPS with a Cognito bearer token. Because each report carries an idempotent client ID, flaky 3G retries never create duplicates—and concurrent edits route to an admin side-by-side conflict queue." | Deduplicated sync on flaky networks; 10-report local rehearsal; S11 conflict resolution (`020`, `037`, `038`). | Appendix A6-9 |
| **8:20–9:00** C3. Admin approval → public results/map | Switch to `/admin#field-reports`, open the newly synced pending test report, click **Approve**, then refresh `/` to show the approved entry reflected in the public impact map / dated results. | "Nothing from the field goes public automatically. Once an admin verifies the report and consent here, it updates the public site's verified results and town-level impact map immediately—completing one trusted loop from field to public." | Approved-data-only public boundary; end-to-end field → admin → public flow (`M22`, `M6`, `S12`). | Appendix A6-10 |

---

## "If Something Breaks" Fallback Plan

| If this fails during the live demo… | Switch immediately to… | What to say calmly |
| --- | --- | --- |
| **Venue Wi-Fi drops or live site stalls (Story A)** | Appendix **A6-1 through A6-5** (live 1440px & 390px screenshots captured from `https://intex.3-08.is404.net/`). | "Venue Wi-Fi is stalling, so let's walk through our captured screenshots of the live production site at `intex.3-08.is404.net`." |
| **Cognito Email-OTP code is delayed >20 seconds (Story B)** | Stay calm, skip straight to Story C on the phone while the email arrives, OR show Appendix **A6-6 through A6-8** (`[TEAM TO FILL]` local/rehearsal admin screenshots). | "Email-OTP delivery can take a few seconds on conference Wi-Fi—while that code arrives, let's look at the captured Admin screens showing the exact CRM, Website Content diff, and audit workflow." |
| **Phone screen mirroring disconnects or Android APK cannot sync (Story C)** | Show `/field/` download page live + Appendix **A6-9 & A6-10** (offline Android & Field Reports review backup screenshots) and cite our verified 10-report replay test in `STATUS.md`. | "Our phone mirroring dropped, so here is the exact Android offline queue and admin approval screen from our 10-report airplane-mode replay test." |
| **Website Content live edit takes a moment to appear** | Hard-refresh (`Ctrl+Shift+R`) once; `/api/public/site-content` sends `Cache-Control: no-store`. If still delayed, show the saved draft diff in Admin. | "The public content API uses `no-store` caching so published edits go live immediately; here is the committed version snapshot in PostgreSQL." |
