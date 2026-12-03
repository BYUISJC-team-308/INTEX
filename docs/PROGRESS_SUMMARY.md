# Team Fix List & Visual-Friction Pass — Progress Summary

**Branch:** `feature/team-fix-list-and-friction-pass` (from `origin/main` @ `8bdad05`)  
**Date:** December 3, 2026  
**Launch reminder:** **Replace sample posts with real updates before launch** (one-click admin action in `/admin#updates` → **Remove all sample posts**).

---

## 1. Organization Short-Name Conflict (Action Needed)

Team notes conflicted between **"SR and C"** and **"SC&A"**, while the client's November 2026 slide deck uses **"SR&C"**.
- **Implemented default:** `ORG_SHORT_NAME = 'SR and C'` in `server/lib/org-brand.js` (per Section 2.2 first instruction).
- **How to change later (one edit + one script):**
  1. Change `export const ORG_SHORT_NAME = '...'` in `server/lib/org-brand.js` (and `field-app-expo/app.json` + `field-app-expo/src/app/_layout.tsx`).
  2. Run `DATABASE_URL=... node scripts/update-org-short-name.js` to update already-published PostgreSQL content rows idempotently (with `"system"` version-history & audit entries).

---

## 2. Per-Item Checklist (`H1–H4`, `A1–A9`, `B1`, `U1`, `C1–C4`, `N1`)

| ID | Status | Evidence & Notes |
| --- | --- | --- |
| **H1** | **Done (interim hero)** | Replaced Home hero default with verified Honiara team portrait (`/assets/about/team.webp`, focal `center 36%`, editable image/alt/focal/scrim in Admin). Outdoor group shot was not yet in `client/public/assets/images/originals/`; 1-click swappable in Admin once supplied. |
| **H2** | **Done** | Added 5 swappable, lazy-loaded Home photos (Hero, beside locked intro `islands.webp`, 3 pillar thumbnails `wash-tank-884` / `businesses-cafe-844` / `jobs`, and optional wide photo band `block-crew-884`), all with WebP/JPEG `srcset`, explicit dimensions, and Admin picker/alt/focal controls; locked Home intro byte-for-byte unchanged; total page weight stays under 1 MB. |
| **H3** | **Done** | Removed `Businesses` and `University projects` from `FOOTER_EXPLORE_ITEMS` in `PublicLayout.jsx` (enforced by automated test in `publicContent.test.js`). |
| **H4** | **Done** | Verified zero `/admin` or `/field` links in public footer and `robots.txt`; staff URLs documented in `docs/RUNBOOK.md`; `noindex, nofollow` sent via Express `X-Robots-Tag` and `<meta name="robots">`. |
| **A1** | **Done (adult crew swap + focal control)** | Replaced clipped child-containing water tank photo in `#sr-people` with verified adult water-tank crew photo (`/assets/banners/wash-tank-884.webp`, focal `center 45%`, people prominent, swappable in Admin). `founders.webp` is held in Admin library pending guardian consent; `water tank 2` not yet in `originals/`. |
| **A2** | **Done** | Removed divider box/line and excess vertical gap between `"What our team does each week"` (`#sr-work`) and Pillar 01. |
| **A3** | **Done** | Removed `border-top` dividing lines between Pillars 01, 02, and 03 in `combined-about.css`; kept numbered structure (`01`, `02`, `03`) with consistent spacing. |
| **A4** | **Done** | Standardized all About & pillar photos (and before/after home-repair pair) to uniform `aspect-ratio: 4 / 3`, `border-radius: 12px`, `object-fit: cover`, and per-image editable `objectPosition` (`focal`) keeping people prominent. |
| **A5** | **Done** | Tightened shared vertical-rhythm tokens (`--section-pad-y: clamp(2.25rem, 4.2vw, 3.5rem)`, `--section-pad-tight-y: clamp(1.5rem, 2.8vw, 2.25rem)`) across About and all public pages. |
| **A6** | **Done** | Removed `<VerifiedActivity>` ("Recent verified activity") and its `/api/public/pillars` fetch from all three About pillar blocks (backend `/api/public/pillars` untouched); added optional editable plain-text blurbs (`work.education.blurb`, `work.water.blurb`, `work.jobs.blurb`, empty and hidden by default — zero invented bios). |
| **A7** | **Done** | Built end-to-end Updates (`db/migrations/031_admin_management_and_updates.sql`, `server/lib/website-updates.js`, `server/routes/updates.js`, `UpdatesPages.jsx`, `UpdatesAdmin.jsx`): About recent-3 block + `/updates` (10/page, list layout with dividers & green accent line for text-only posts) + `/updates/:slug`, 4 flagged sample posts (2 with image, 2 without), sanitization, consent/alt-text publish gates, version history, viewer read-only, admin-only `"Remove all sample posts"`, and dynamic `/sitemap.xml`. |
| **A8** | **Done** | Standardized all pills, badges, tags, step numbers, sample banners, and card accents across the public site to unified brand-green tokens (`--pill-bg: #E3EFE8`, `--pill-border: #B3D4C0`, `--pill-text: #1B4D32` >7.5:1 AAA, `--card-accent: #2E7D4F`), keeping all status text labels intact. |
| **A9** | **Done** | Removed `<nav className="srca-about__menu">` ("On this page" links block) and `<section id="sr-university">` ("University projects" block) from `CombinedAboutPage.jsx` and retired their unused CSS/editor fields. |
| **B1** | **Done** | Added full Businesses management in Admin (`BusinessesAdmin.jsx`, `/api/admin/businesses`, migration `031`): create, edit, reorder (up/down), publish/unpublish, archive/restore, role checks, audit logging, live card & profile preview, and automatic public `/businesses`, `/businesses/:slug`, and `/sitemap.xml` sync. |
| **U1** | **Done** | Extended University Admin (`UniversityBoard.jsx`, `UniversityRubricsAdmin.jsx`, `server/routes/university-admin.js`, migration `031`): editable page content (title, intro, steps, constraints, funding range, deadline), open-problem management, normalized 3NF `review_rubric` + `review_rubric_item` CRUD/duplicate/archive, per-project rubric attachment, and optional per-project `"Show rubric publicly"` toggle (off by default, renders under `"How we review applications"`). |
| **C1** | **Done** | Centered and widened Contact form in `.src-contact-wrap` (`max-width: 48rem` / `768px`, full width on mobile). |
| **C2** | **Done** | Removed redundant Contact intro blurb and standalone privacy policy links in Contact body; **kept the required privacy policy link inside the consent checkbox label** and footer (per project brief requirement). |
| **C3** | **Done** | Removed the 3-column `"Ways to connect"` links block below `"Send a note to our team"` on `/contact` (kept IDs retired cleanly in `website-fields.js`). |
| **C4** | **Done** | Reconciled Contact form, CRM intake/display, and Privacy Policy: made `organization_role` required alongside `organization_name` for non-individual inquiries (`funder`, `university`, `business`) in both `ContactPage.jsx` and `server/lib/crm-intake.js`, exposed `aiUseConsent` in `crm-contacts.js`, and aligned `privacy.policy.collect` 1-to-1 with every collected field. |
| **N1** | **Done** | Replaced all user-visible abbreviation variants (`SRCA`, `SR&C`, `SR & C`, `SC&A`, `S.R.C.A.`) across public pages, admin UI, server messages/seeds/AI prompts, Expo field app (`app.json`, `_layout.tsx`), and user-facing docs with `ORG_SHORT_NAME`, verified by automated test in `publicContent.test.js`; internal identifiers untouched. |

---

## 3. Photo Inventory & Consent Status

- **Missing teammate originals (`client/public/assets/images/originals/` not yet in repo):** outdoor group shot, `8953`, `education 1`, `education 2`, `home construction`, `EC24BE1`, `water tank 2`.
- **Missing consent file:** `docs/PHOTO_CONSENT.md` not yet in repo; therefore child-containing photos default to `pending` and are **not published publicly**.

| File | Shows | Used on | Dimensions | Consent status |
| --- | --- | --- | --- | --- |
| `/assets/about/team.webp` | Honiara office team (adults) | Home interim hero, About hero | 1000×750 (98 KB) | `confirmed` (client adult portrait; log written follow-up) |
| `/assets/about/islands.webp` | Coastal homes & wooden jetty | Home intro photo, About context | 1000×750 (109 KB) | `not_required` |
| `/assets/banners/wash-tank-884.webp` | Adult crew framing around water tank | Home Water pillar, About `#sr-people`, Updates sample #1 | 884×620 (74–148 KB) | `confirmed` (adult crew; log written follow-up) |
| `/assets/banners/block-crew-884.webp` | Adult crew laying concrete blocks | Home wide photo band, Admin library | 884×620 (198–282 KB) | `confirmed` (adult crew; log written follow-up) |
| `/assets/banners/businesses-cafe-844.webp` | Adult Honiara café team meeting | Home Education pillar, About Education, Businesses banner, Updates sample #3 | 844×540 (104–185 KB) | `confirmed` (adult team; log written follow-up) |
| `/assets/about/jobs.webp` | Adults in small business class | Home Jobs pillar, About Jobs | 1000×750 (68 KB) | `confirmed` (adult class; log written follow-up) |
| `/assets/about/water.webp` | Installed home water tank on block pad | About Clean water & shelter | 750×1000 (70 KB) | `not_required` |
| `/assets/about/home-before.webp`, `home-after.webp` | House repair before & after | About Clean water & shelter pair | 1000×750 (67–89 KB) | `not_required` |
| `/assets/about/founders.webp` | Adults & **9 identifiable children** beside tank | **Admin library only (NOT published)** | 750×1000 (68 KB) | **`pending` — Guardian consent not recorded** |
| `/assets/about/education.webp` | **~15 uniformed schoolchildren** in classroom | **Admin library only (NOT published)** | 1000×750 (60 KB) | **`pending` — Guardian consent not recorded** |

---

## 4. Spacing Token Deltas & Visual-Friction Defects Log

### Shared Token Changes (`public.css` & `combined-about.css`)
| Token / Rule | Before | After |
| --- | --- | --- |
| `--section-pad-y` (`.src-band`, `.srca-about__section`) | `clamp(2.75rem, 5.5vw, 4.25rem)` (44–68px) | `clamp(2.25rem, 4.2vw, 3.5rem)` (36–56px, ~20–25% tighter) |
| `--section-pad-tight-y` (`.src-band--tight`) | `clamp(1.75rem, 3.5vw, 2.5rem)` (28–40px) | `clamp(1.5rem, 2.8vw, 2.25rem)` (24–36px) |
| `--heading-gap` (heading bottom margin) | `1.25rem` / `1rem` mixed | Unified `1rem` (`16px`) + `text-wrap: balance` |
| Paragraph rhythm | Mixed `1.1rem` / `1rem` | Unified `1em` + `text-wrap: pretty`, `66–68ch` measure |
| Pill & badge colors (`A8`) | Beige, pale gold `#F3E5C2`, cool blue `#E7EEF8`, gray | Unified `--pill-bg: #E3EFE8`, `--pill-border: #B3D4C0`, `--pill-text: #1B4D32` |
| Anchored scroll clearance | Missing on generic `[id]` | `.src-site [id] { scroll-margin-top: 5.5rem; }` |

### Visual-Friction Defects Fixed (Baseline → Fix)
1. **About `#sr-people` (`1280px`/`768px`/`360px`):** Water tank photo cropped too high (top of tank/sky) and showed unconsented children → replaced with verified adult water-tank crew (`wash-tank-884.webp`), uniform `4:3` crop, `object-position: center 45%`.
2. **About under "What our team does each week" (`1280px`):** Double vertical gap + horizontal rule before Pillar 01 → merged `#sr-work` and pillars 01–03 seamlessly with zero divider box/rules.
3. **About pillar & home-repair photos (`1280px`/`360px`):** Mixed heights (`330px` vs `190px` letterbox strip) and clipped heads → standardized all to `aspect-ratio: 4 / 3`, `12px` radius, tuned per-image focal points.
4. **Businesses & University pills (`1280px`):** Four mismatched pill colors (tan, cream-gold, blue-lavender, gray) → unified to brand green tokens across every page.
5. **Contact (`1280px`/`360px`):** 2-column split with duplicated maintenance blurb, standalone privacy link, and top links block → single centered `48rem` form container with privacy policy linked directly inside the consent checkbox label.

---

## 5. Four Sample Updates (For Human Approval Before Presentation)

All four are flagged `isSample: true` in `server/lib/website-updates.js` and can be removed in one click by an Admin in `/admin#updates` → **Remove all sample posts**:

1. **What a home WASH station includes** (`Clean water & shelter`, `2026-12-03`, with cover image `wash-tank-884.webp`) — explains the 4 parts of a home WASH station (rainwater tank, toilet, shower, sink), notes 105 WASH stations serving 450+ people *"as of November 2026, SR and C program data"*, and explains that local crews do the building.
2. **How school fees keep children in class** (`Education`, `2026-12-02`, no cover image) — explains school fees from Nursery through Form 7, authorized Church P-13 provider status, 977 children and youth kept in school *"as of November 2026, SR and C program data"*, uniforms/books/supplies, and mentoring.
3. **Why we start with a job before a business** (`Job creation`, `2026-12-01`, with cover image `businesses-cafe-844.webp`) — cites the World Bank June 2026 jobs gap (9,000 youth / 2,100 formal jobs), the non-blaming 600+ microloans lesson, 110 local employees *"as of November 2026, SR and C program data"*, and the two six-month pilots (café and shave ice shop; farming and gardens).
4. **How home repairs also create local work** (`Clean water & shelter`, `2026-11-30`, no cover image) — explains home repairs and cyclone reinforcement for widows, elderly, and single parents, 65 widows and single mothers receiving food support *"as of November 2026, SR and C program data"*, and local builder paychecks.

---

## 6. Contact Form / CRM / Privacy Alignment (`C4`)

- **Reconciled discrepancy 1:** `organization_role` was previously optional for non-individual inquiries (`funder`, `university`, `business`); updated both `ContactPage.jsx` and `server/lib/crm-intake.js` to require both `organization_name` and `organization_role` for non-individual types, matching the brief.
- **Reconciled discrepancy 2:** Exposed `aiUseConsent` (`i.ai_use_consent`) in `server/lib/crm-contacts.js` so CRM staff see every stored consent flag.
- **Reconciled discrepancy 3:** Updated `privacy.policy.collect` in `server/lib/website-fields.js` so every collected Contact and University Application field matches 1-to-1.

---

## 7. Schema Migration & Files Touched

- **Additive migration (1 file):** `db/migrations/031_admin_management_and_updates.sql`
- **Server-side:** `server/lib/org-brand.js` *(new)*, `server/lib/photo-library.js` *(new)*, `server/lib/website-updates.js` *(new)*, `server/lib/admin-catalog-stores.js` *(new)*, `server/routes/updates.js` *(new)*, `server/routes/university-admin.js` *(new)*, `server/routes/businesses.js`, `server/routes/university.js`, `server/index.js`, `server/lib/website-fields.js`, `server/lib/public-catalog-seed.js`, `server/lib/public-field-reports.js`, `server/lib/public-field-reports.test.js`, `server/lib/ai-provider.js`, `server/lib/university-application.js`, `server/lib/crm-intake.js`, `server/lib/crm-contacts.js`, `server/routes/team-fix-list.test.js` *(new)*, `scripts/update-org-short-name.js` *(new)*
- **Admin-side (flagged for Bryce):** `client/features/admin/AdminApp.jsx`, `client/features/admin/StaffSignIn.jsx`, `client/features/admin/WebsiteContent.jsx`, `client/features/admin/UniversityBoard.jsx`, `client/features/admin/BusinessesAdmin.jsx` *(new)*, `client/features/admin/UpdatesAdmin.jsx` *(new)*, `client/features/admin/UniversityRubricsAdmin.jsx` *(new)*, `client/features/admin/publicContent.test.js`
- **Public & Field App:** `client/features/public/HomePage.jsx`, `client/features/public/CombinedAboutPage.jsx`, `client/features/public/combined-about.css`, `client/features/public/ContactPage.jsx`, `client/features/public/PublicLayout.jsx`, `client/features/public/PublicApp.jsx`, `client/features/public/publicRoutes.js`, `client/features/public/UpdatesPages.jsx` *(new)*, `client/features/public/updates.css` *(new)*, `client/features/public/BusinessesPage.jsx`, `client/features/public/UniversityBoardPages.jsx`, `client/features/public/ImpactMap.jsx`, `client/features/public/imageCredits.js`, `client/features/public/config.js`, `client/features/public/hero-video.css`, `client/features/public/public.css`, `client/features/public/businesses-university.css`, `field-app-expo/app.json`, `field-app-expo/src/app/_layout.tsx`
- **Docs:** `docs/PROGRESS_SUMMARY.md` *(new)*, `docs/IMAGE_CREDITS.md`, `docs/RUNBOOK.md`, `PLACEHOLDERS.md`, `DECISIONS.md`, `STATUS.md`, `docs/PROJECT_MAP.md`

---

## 8. Remaining Items to Resolve with SR and C

1. **Confirm official short name:** Confirm `"SR and C"` vs `"SR&C"` vs `"SC&A"` (1-line constant edit in `server/lib/org-brand.js` + run `scripts/update-org-short-name.js`).
2. **Supply original photos & consent records:** Drop outdoor group shot and `8953`, `education 1`, `education 2`, `home construction`, `EC24BE1`, `water tank 2` into `client/public/assets/images/originals/`, and record guardian consent (`docs/PHOTO_CONSENT.md` or Admin) for `founders.webp` and `education.webp` before publishing any photo with children.
3. **Approve or remove the 4 sample Updates posts** before public launch.
4. **Optional client-confirmed copy (currently empty & hidden):** Founder names/bios, board roster, optional pillar team blurbs, legal registration paperwork, confirmed partners, named staff contact, privacy contact email, University funding range, and application deadline.
5. **Apply migration `031_admin_management_and_updates.sql`** on production RDS when ready for durable PostgreSQL storage of new Businesses/Rubrics/Updates (routes degrade cleanly beforehand).
6. **Pre-existing baseline test note:** `scripts/run-c9-bedrock-eval.test.js` (`C9-001: abstained`) was already failing on `origin/main` (`8bdad05`) before our changes and was left untouched as out of scope.
