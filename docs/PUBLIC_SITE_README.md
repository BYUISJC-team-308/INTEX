# Public Website Foundation — Solomon Rise & Care Association

This guide documents the four-page public front-end foundation integrated inside Team 308's React + Vite PERN application (`client/features/public/`).

## Running locally

```bash
npm ci
npm run dev
```

Open http://localhost:5173/ (Home), `/about`, `/our-work`, and `/contact`. Express serves `/api/*` on port `3000`, and in production `npm run build && npm start` serves the compiled bundle from `client/dist` with fallback routing to all four public paths.

## Folder structure

```text
client/
├── App.jsx                             # Area router (public site vs. internal /admin & /field shell)
├── index.html                          # Document metadata, Open Graph, favicon, no-JS opt-in script
├── public/
│   ├── assets/brand/
│   │   ├── logo.svg                    # Placeholder brand mark (replace with final logo)
│   │   └── favicon.svg                 # Placeholder favicon
│   ├── data/metrics.json               # Headline program metrics (asOf + source)
│   ├── robots.txt
│   └── sitemap.xml
└── features/public/
    ├── PublicApp.jsx                   # Public router, View Transitions API, IntersectionObserver reveals
    ├── PublicLayout.jsx                # Sticky header, mobile disclosure nav, footer, WaveDivider, PhotoPlaceholder
    ├── HomePage.jsx                    # Hero, heartfelt intro, metrics band, pillars, job-first band, CTA
    ├── AboutPage.jsx                   # Mission & goals, Solomon Islands stats & timeline, founders placeholder, transparency
    ├── OurWorkPage.jsx                 # Sticky sub-nav, 3 pillars, SVG jobs-gap chart, microloan lesson, 3 pilot cards
    ├── ContactPage.jsx                 # 14-field accessible inquiry form, conditional fields, honeypot, mock submit
    ├── config.js                       # Single config point: METRICS_ENDPOINT, API_ENDPOINT, USE_MOCK_API
    ├── metricsData.js                  # fetch() loader + prerendered baseline fallback + Intl.NumberFormat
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

## Editing metrics & replacing placeholders

- **Headline metrics:** Edit `client/public/data/metrics.json` (and mirror fallback values in `client/features/public/metricsData.js`). Every displayed number carries `As of <asOf> · Source: <source>` and binds via `data-metric="..."`.
- **Placeholders:** See [PLACEHOLDERS.md](../PLACEHOLDERS.md) for the complete list of `[BRACKETED_ALL_CAPS]` tokens, files, and required assets/consent records.

## Database & API integration hooks (`DB-HOOK`)

Search for `DB-HOOK:` across `client/features/public/`:

1. `client/features/public/config.js` — `METRICS_ENDPOINT`: swap `/data/metrics.json` for `/api/metrics/headline` or `/api/public/overview` once PostgreSQL approved-field-report aggregation is live.
2. `client/features/public/config.js` & `ContactPage.jsx` — `API_ENDPOINT` (`/api/inquiries`) + `USE_MOCK_API = false`: connects `snake_case` inquiry form payload directly to the Express/PostgreSQL `inquiries` table.
3. `client/features/public/PublicLayout.jsx` — `PhotoPlaceholder` `data-consent-id=""`: connects each published photo to a verified photo-consent record (mandatory for photos of children).
4. `client/features/public/ContactPage.jsx` — Named contact card (`[CONTACT_NAME]`, `[CONTACT_ROLE]`, `[CONTACT_EMAIL]`): connect to staff contact table.
5. `client/features/public/OurWorkPage.jsx` — Success story slots (`[EDUCATION_STORY]`, `[WATER_SHELTER_STORY]`, `[JOBS_STORY]`): connect to approved stories filtered by pillar.

## Known gaps & unfinished items

- **Self-hosted WOFF2 fonts:** System serif/sans fallback stack is active until Latin WOFF2 subsets for Source Serif 4 and Inter are added to `client/public/assets/fonts/` and `@font-face` rules in `public.css` are uncommented.
- **Photography & founder details:** Real SR&C photography (with recorded consent) and approved founder names/bios are pending from the client.
- **Backend inquiry storage & rate limiting:** Contact form currently runs in mock mode (`USE_MOCK_API = true`) with a client-side honeypot + timing stub; real server-side validation, spam protection, and PostgreSQL persistence will connect via `POST /api/inquiries`.
- **DECISIONS.md metrics reconciliation:** `server/routes/public.js` (`GET /api/public/overview`) remains empty (`awaiting_approved_reports`) so existing CI tests pass; baseline SR&C program data from the November 2026 brief is served separately from `/data/metrics.json` until the team aligns `DECISIONS.md` and database aggregation.
- **Service worker:** Skipped for now to avoid stale-cache issues during rapid iteration; add once production assets stabilize.
