# Presentation Placeholders & Pre-Flight Checklist

Every bright yellow `[TEAM TO FILL: ...]` box in `INTEX_Presentation.pptx` and every `[TEAM TO FILL]` assignment in `DEMO_SCRIPT.md` and `QA_PREP.md` is listed below so the team can finish everything in minutes without hunting through files.

---

## 1. Yellow Placeholders in `INTEX_Presentation.pptx`

| Slide | Placeholder Label | What Is Needed | Where to Find / Generate It | Done? |
|---|---|---|---|---|
| **Slide 1** (Title) | `[TEAM TO FILL: Team 3-08 presenter names]` | Full names of all Team 3-08 presenters in speaking order. | Team roster / Trello board. | [ ] |
| **Slide 7** (Slow Data & Trust — Left) | `[TEAM TO FILL: Lighthouse mobile scores — Home / About / Contact]` | Real Chrome DevTools Lighthouse Mobile scores (Performance / Accessibility / Best Practices / SEO) for `/`, `/about`, and `/contact` on `https://intex.3-08.is404.net`. | Run Lighthouse (Mobile, Navigation mode) in Chrome DevTools against `https://intex.3-08.is404.net` (incognito window). | [ ] |
| **Slide 7** (Slow Data & Trust — Right) | `[TEAM TO FILL: axe / WAVE WCAG 2.2 AA audit score]` | Exact automated accessibility check summary (e.g., `"0 critical / 0 serious axe violations on Home, About, Contact"`). | Run axe DevTools or WAVE browser extension on `/`, `/about`, `/contact`, and `/accountability`. | [ ] |
| **Slide 10** (Costs & Ownership) | `[TEAM TO FILL: Final isolated SR&C monthly AWS cost range ($X–$Y/mo) from Lot's R16 PDF]` | Isolated monthly AWS estimate for SR&C's standalone production stack (`2× t3.micro`, ALB, Multi-AZ `db.t4g.micro`, Secrets Manager, Cognito, SES). | Lot's AWS Pricing Calculator export / R16 Infrastructure Handoff PDF (see `docs/COSTS_AND_OWNERSHIP.md` and `docs/R16_INFRASTRUCTURE_HANDOFF_DRAFT.md`). | [ ] |
| **Slide 12** (AI Disclosure) | `[TEAM TO FILL: Confirm & adjust per-member AI tool list]` | Verify every AI tool used by all four teammates (currently lists Antigravity and Claude; add Codex, ChatGPT, Copilot, etc. if any teammate used them). | Quick 2-minute check across all 4 team members. | [ ] |
| **Appendix A1** (ERD & 3NF Schema) | `[TEAM TO FILL: Insert high-resolution PNG of Bryce's full 3NF ERD...]` | High-resolution PNG export of Bryce's complete 3NF ERD diagram covering the normalized PostgreSQL schema. | Google Drive / R6–R7 normalization workbook (linked from `db/bootstrap/README.md`). | [ ] |
| **Appendix A4** (Monthly Cost Breakdown) | `[TEAM TO FILL: Final isolated SR&C monthly cost range (low–high USD/mo) & AWS Pricing Calculator assumptions from Lot R16 PDF]` | Same isolated monthly cost range as Slide 10 plus the key calculator assumptions (e.g., 730 hrs/mo, us-west-2 on-demand). | Lot's R16 Infrastructure Handoff PDF / AWS Pricing Calculator link. | [ ] |
| **Appendix A5** (Verification Evidence) | `[TEAM TO FILL: Lighthouse mobile Perf/A11y/Best Practices/SEO scores & axe check summary]` | Full Lighthouse mobile breakdown (Perf / A11y / BP / SEO) and axe summary matching Slide 7. | Same Chrome Lighthouse & axe DevTools run as Slide 7. | [ ] |
| **Appendix A6b** (Demo Backup — Slot 1) | `[TEAM TO FILL: A6-7 Local/rehearsal Admin CRM screenshot (synthetic example.test inquiry only)]` | Screenshot of signed-in Admin CRM showing a synthetic `example.test` inquiry with status/owner/notes (ZERO real people or emails). | Capture from local rehearsal or staging admin using a synthetic test inquiry. | [ ] |
| **Appendix A6b** (Demo Backup — Slot 2) | `[TEAM TO FILL: A6-8 Local/rehearsal Website Content draft diff & Updates consent gate]` | Screenshot of Website Content named draft diff + Updates consent confirmation gate. | Capture from local rehearsal admin session. | [ ] |
| **Appendix A6b** (Demo Backup — Slot 3) | `[TEAM TO FILL: A6-9b & A6-10 Expo Android offline queue & Admin Field Reports approval screen]` | Side-by-side or single screenshot of the Expo Android offline queue (`Pending sync`) and Admin `#field-reports` approval review screen. | Capture on Android phone/emulator in airplane mode + local rehearsal Admin `#field-reports`. | [ ] |
| **Appendix A8** (Scrum — Top Right) | `[TEAM TO FILL: Insert Intex 3-08 Trello Board final snapshot PNG]` | Clean screenshot of the final Intex 3-08 Trello board showing completed sprint cards and ownership. | Capture from live Intex 3-08 Trello board. | [ ] |
| **Appendix A8** (Scrum — Bottom Right) | `[TEAM TO FILL: Insert Sprint 1–4 Burndown Chart PNG / FigJam export]` | Sprint 1–4 burndown chart or velocity visual. | Export from team Scrum tracker / FigJam / spreadsheet. | [ ] |
| **All Slides** (Speaker Notes) | `Presenter: [TEAM TO FILL]` | Assign one teammate name to each slide's speaker notes so transitions are automatic. | Team rehearsal run-through (see Section 2 below). | [ ] |

---

## 2. Speaker & Responder Assignments in Docs

| File | Placeholder | What Is Needed | Done? |
|---|---|---|---|
| `docs/presentation/DEMO_SCRIPT.md` | Presenter / Driver table (Stories A, B, C) | Assign one **Talking** presenter and one **Driving** operator for each of the 3 demo stories. | [ ] |
| `docs/presentation/QA_PREP.md` | Primary & Backup Responder table (Q1–Q20) | Assign one primary and one backup teammate for every Q&A topic so any teammate can answer confidently. | [ ] |
| `docs/presentation/QA_PREP.md` | Q7 isolated monthly cost range (`[TEAM TO FILL: $X–$Y/mo]`) | Fill in the exact isolated monthly cost range from Lot's R16 PDF so Slide 10, A4, and Q7 match word for word. | [ ] |

---

## 3. High-Impact Pre-Presentation Checks (Live Site Discrepancies Found Dec 4)

These are **not** deck bugs—they are real discrepancies spotted while verifying the live production deployment (`https://intex.3-08.is404.net`) against `origin/main`:

1. **Check live `/admin` deployment before presenting:** On December 4, live `https://intex.3-08.is404.net/admin` still displayed a personal Gmail address (`lotstarr@gmail.com`) in the `"Need access?"` note, even though `origin/main` (`StaffSignIn.jsx`) already removed it in favor of generic admin guidance. Confirm the latest `main` commit finished deploying to Elastic Beanstalk before the presentation so no personal email appears during Story B! *(Because of this, we intentionally excluded `/admin` from our captured `screens/` folder and used `accountability-desktop.jpg` on A6b.)*
2. **Optional 10-minute quick win for `<1 MB` page weight:** Converting `client/public/assets/brand/logo-color.png` (currently **425 KB**) to SVG or WebP drops `/businesses` (1,058 KB) and `/about` (1,229 KB) under 1 MB immediately, and resizing/compressing the Home hero JPEGs drops Home under 1 MB too. If the team ships that before Friday's presentation, re-measure and update Slides 7 & A5!
3. **Demo account & Android phone readiness:** Verify the Cognito Email-OTP MFA inbox is open on a side device (never projected on the main screen) and confirm the Expo Android phone has the latest build installed and a test report ready to queue in airplane mode.
