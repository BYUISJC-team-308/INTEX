# Public Website Foundation — Solomon Rise & Care Association

This guide documents the public front-end inside Team 308's React + Vite PERN application (`client/features/public/`).

## Running locally

```bash
npm ci
npm run dev
```

Open http://localhost:5173/ (Home), `/about` (About and Our Work), `/businesses` (plus `/businesses/:slug`), `/university-projects` (plus `/university-projects/:slug` and `/university-projects/apply`), and `/contact`. Legacy `/our-work` links land at the relevant `/about` section. Express serves `/api/*` on port `3000`, and in production `npm run build && npm start` serves the compiled bundle from `client/dist` with fallback routing to public paths.

## Folder structure

```text
client/
├── App.jsx                             # Area router (public site vs. internal /admin & /field shell)
├── index.html                          # Document metadata, Open Graph, favicon, no-JS opt-in script
├── public/
│   ├── assets/brand/
│   │   ├── logo-color.png              # Approved full-color header logo
│   │   └── srca-icon.png               # Compact full-color mark for browser tabs
│   ├── robots.txt
│   └── sitemap.xml
└── features/public/
    ├── PublicApp.jsx                   # Public router, View Transitions API, IntersectionObserver reveals
    ├── PublicLayout.jsx                # Sticky header (4 nav links + Get in contact CTA), mobile nav, footer with Photo credits
    ├── PageBanner.jsx                  # Shared page-header banner (photo, Solomon Islands archipelago SVG, or brand watermark fallback)
    ├── page-banner.css                 # Shared PageBanner dimensions, WCAG AA scrims, native-width cap, and /credits styles
    ├── HomePage.jsx                    # Trimmed Home (~220 words): hero video/poster, locked intro, metrics, compact pillars, map, quiet links, CTA
    ├── useHeroVideo.js                 # Progressive hero video loader, bandwidth/motion gates, loop dissolve, pause control
    ├── hero-video.css                  # Full-bleed hero backdrop layers, navy scrim, fade transitions, pause pill
    ├── ImpactMap.jsx                   # Public map shell; empty until approved location projection is integrated
    ├── CombinedAboutPage.jsx           # Story, three pillars, approved results, accountability (business/university links point to canonical pages)
    ├── combined-about.css              # Combined About layout
    ├── BusinessesPage.jsx              # /businesses index and /businesses/:slug profiles with SR&C cafe-team banner
    ├── UniversityBoardPages.jsx        # /university-projects board, /:slug detail, /apply form with archipelago SVG banner
    ├── businesses-university.css       # Focused styles for Businesses and University Project Board
    ├── ContactPage.jsx                 # Inquiry form foundation with PageBanner brand fallback
    ├── CreditsPage.jsx                 # /credits attribution page rendered from imageCredits.js
    ├── imageCredits.js                 # Single source of truth for public photo and graphic credits (mirrors docs/IMAGE_CREDITS.md)
    ├── config.js                       # Public metrics and inquiry endpoints
    ├── metricsData.js                  # Approved-results fetch loader + empty fallback + Intl.NumberFormat
    ├── public.css                      # Design tokens, base, layout, components, pages, reduced-motion overrides
    └── optimize-images.mjs             # Helper script to generate 480/800/1200px WebP + JPEG assets
```

## Design tokens (`client/features/public/public.css`)

- `--color-bg: #F5F1E6` (warm cream)
- `--color-surface: #FFFEF9` (cards)
- `--color-surface-2: #E6DFCC` (sand bands)
- `--color-navy: #12284C` / `--color-navy-700: #1B3A6B`
- `--color-green: #2E7D4F` / `--color-green-700: #23633E` (high-contrast AA on sand)
- `--color-gold: #E2A82E` (small text on dark navy only — 8.1:1 AAA)
- `--color-text: #1B2433` / `--color-text-muted: #5B6575`
- `--color-border: #D9D2BE` / `--color-error: #B3261E` / `--color-focus: #1B5FD1`
- Light-only theme in this pass to guarantee verified WCAG 2.2 AA contrast on every pairing.

## Publishing metrics & replacing placeholders

- **Headline metrics:** Home and About read `GET /api/public/overview` and display figures only when it returns `status: "published"` with approved, consent-appropriate metrics. Until then they show an unavailable message. Add approved aggregation server-side; do not restore static or fallback impact figures.
- **Placeholders:** See [PLACEHOLDERS.md](../PLACEHOLDERS.md) for the complete list of `[BRACKETED_ALL_CAPS]` tokens, files, and required assets/consent records.

## Database & API integration hooks (`DB-HOOK`)

Search for `DB-HOOK:` across `client/features/public/`:

1. `server/routes/public.js` — implement approved field-report aggregation behind the existing `/api/public/overview` endpoint, including a published status and as-of/source metadata.
2. Verify the M13 review-branch inquiry flow and shared spam protection before exposing the form through `GET /api/inquiries/status`.
3. `client/features/public/PublicLayout.jsx` — `PhotoPlaceholder` `data-consent-id=""`: connects each published photo to a verified photo-consent record (mandatory for photos of children).
4. `client/features/public/ContactPage.jsx` — Add a named contact only after staff contact details are approved.
5. `client/features/public/CombinedAboutPage.jsx` — Published stories and verified pillar activity appear on About. Add per-pillar story filtering after the data contract supports it.
6. `client/features/public/ImpactMap.jsx` — The home page map reads `/api/public/map`; publish only approved, consent-appropriate, community-level locations through the server projection in [PUBLIC_MAP_CONTRACT.md](PUBLIC_MAP_CONTRACT.md).

## Known gaps & unfinished items

- **Self-hosted WOFF2 fonts:** System serif/sans fallback stack is active until Latin WOFF2 subsets for Source Serif 4 and Inter are added to `client/public/assets/fonts/` and `@font-face` rules in `public.css` are uncommented.
- **Photography & founder details:** Eight organization-supplied optimized photos are used on About with Lot's permission. Per-image consent records, withdrawal controls, and final board/partner details remain follow-up work.
- **Backend inquiry storage & rate limiting:** The contact page keeps submissions unavailable unless the server enables intake. The M13 branch has tested local PostgreSQL persistence. Production activation still needs shared abuse protection.
- **Approved metrics:** `GET /api/public/overview` currently returns `awaiting_approved_reports` and no figures. No static impact totals are served publicly.
- **Service worker:** Skipped for now to avoid stale-cache issues during rapid iteration; add once production assets stabilize.
