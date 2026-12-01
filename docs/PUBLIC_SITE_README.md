# Public Website Foundation — Solomon Rise & Care Association

This guide documents the three-page public front end integrated inside Team 308's React + Vite PERN application (`client/features/public/`).

## Running locally

```bash
npm ci
npm run dev
```

Open http://localhost:5173/ (Home), `/about`, and `/contact`. Legacy `/our-work` (and `/our-work.html`) URLs redirect client-side to `/about` while preserving `#education`, `#water-shelter`, and `#jobs` anchors. Express serves `/api/*` on port `3000`, and in production `npm run build && npm start` serves the compiled bundle from `client/dist`.

## Folder structure

```text
client/
├── App.jsx                             # Area router (public site vs. internal /admin & /field shell)
├── index.html                          # Document metadata, Open Graph, favicon, no-JS opt-in script
├── public/
│   ├── assets/brand/
│   │   ├── logo.svg                    # Placeholder brand mark (replace with final logo)
│   │   └── favicon.svg                 # Placeholder favicon
│   ├── robots.txt
│   └── sitemap.xml
└── features/public/
    ├── PublicApp.jsx                   # Public router, /our-work redirect, View Transitions, scroll reveals
    ├── PublicLayout.jsx                # Sticky header, mobile disclosure nav, footer, PillarIcon, PhotoPlaceholder, SoftCtaBand
    ├── PublicContent.jsx               # React context wiring live public pages + admin preview to publicContent.js
    ├── publicContent.js                # Shared editorial copy defaults used by public pages and /admin Website Content
    ├── publicRoutes.js                 # Canonical route definitions (/, /about, /contact) and resolvePublicPath()
    ├── HomePage.jsx                    # Hero, locked heartfelt intro, approved metrics band, compact pillars, ImpactMap, CTA
    ├── ImpactMap.jsx                   # Public map shell; empty until approved location projection is integrated
    ├── AboutPage.jsx                   # Mission, founders/team placeholders, Education/Water/Jobs sections, context row, governance note, CTA
    ├── ContactPage.jsx                 # Inquiry form foundation; unavailable until persistence is connected
    ├── config.js                       # Single config point: METRICS_ENDPOINT, API_ENDPOINT, USE_MOCK_API
    ├── metricsData.js                  # Approved-results fetch loader + empty fallback + Intl.NumberFormat
    ├── mapData.js                      # Public map marker filtering helper
    ├── public.css                      # Design tokens, base, layout, components, pages, reduced-motion overrides
    ├── impact-map.css                  # Leaflet map layout styles
    └── optimize-images.mjs             # Helper script to generate 480/800/1200px WebP + JPEG assets
```

## Design tokens (`client/features/public/public.css`)

- `--color-bg: #F5F1E6` (warm cream page canvas used continuously across sections)
- `--color-surface: #FFFEF9` (elevated surface for form panel, map details, and admin previews)
- `--color-surface-2: #E6DFCC` (subtle sand accents, nav active state, badges, and admin preview band)
- `--color-navy: #12284C` / `--color-navy-700: #1B3A6B` (headings, Metrics band, Closing CTA, footer)
- `--color-green: #2E7D4F` / `--color-green-700: #23633E` (high-contrast AA on cream/sand)
- `--color-gold: #E2A82E` (accent on dark navy only — 8.1:1 AAA)
- `--color-text: #1B2433` / `--color-text-muted: #5B6575`
- `--color-border: #D9D2BE` / `--color-error: #B3261E` / `--color-focus: #1B5FD1`
- Light-only theme in this pass to guarantee verified WCAG 2.2 AA contrast on every pairing.

## Publishing metrics & replacing placeholders

- **Headline metrics:** Home and About read `GET /api/public/overview` and display SR&C figures only when that endpoint returns `status: "published"` with approved, consent-appropriate metrics. Until then Home shows an unavailable message and About omits unpublished counts. Add approved aggregation server-side; do not restore static or fallback impact figures.
- **Placeholders:** See [PLACEHOLDERS.md](../PLACEHOLDERS.md) for the complete list of `[BRACKETED_ALL_CAPS]` tokens, files, and required assets/consent records.

## Database & API integration hooks (`DB-HOOK`)

Search for `DB-HOOK:` across `client/features/public/`:

1. `server/routes/public.js` — implement approved field-report aggregation behind the existing `/api/public/overview` endpoint, including a published status and as-of/source metadata.
2. `client/features/public/config.js` & `ContactPage.jsx` — implement and verify persistent `POST /api/inquiries` with server validation and spam protection before setting `USE_MOCK_API = false` and exposing the form.
3. `client/features/public/PublicLayout.jsx` — `PhotoPlaceholder` `data-consent-id=""`: connects each published photo to a verified photo-consent record (mandatory for photos of children).
4. `client/features/public/ContactPage.jsx` — Add a named contact only after staff contact details are approved.
5. `client/features/public/ImpactMap.jsx` — The home page map reads `/api/public/map`; publish only approved, consent-appropriate, community-level locations through the server projection in [PUBLIC_MAP_CONTRACT.md](PUBLIC_MAP_CONTRACT.md).

## Known gaps & unfinished items

- **Self-hosted WOFF2 fonts:** System serif/sans fallback stack is active until Latin WOFF2 subsets for Source Serif 4 and Inter are added to `client/public/assets/fonts/` and `@font-face` rules in `public.css` are uncommented.
- **Photography & founder details:** Real SR&C photography (with recorded consent) and approved founder names/story are pending from the client.
- **Backend inquiry storage & rate limiting:** The contact page clearly states that online inquiries are unavailable while `USE_MOCK_API = true`. The form must remain hidden until real server-side validation, spam protection, and PostgreSQL persistence are verified.
- **Approved metrics:** `GET /api/public/overview` currently returns `awaiting_approved_reports` and no figures. No static impact totals are served publicly.
- **Service worker:** Skipped for now to avoid stale-cache issues during rapid iteration; add once production assets stabilize.
