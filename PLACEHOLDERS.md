# Public Site Placeholders Inventory

Every unresolved fact, asset, or URL on the Solomon Rise & Care Association public site uses a bracketed `[ALL_CAPS]` token and the `.placeholder` visual pattern so nothing unfinished appears fake. Search for `[` across `client/` to audit remaining items before launch.

| Token | File(s) | What real content or asset is needed |
| --- | --- | --- |
| `[BRAND_LOGO_SVG]` | `client/public/assets/brand/logo.svg`, `client/features/public/PublicLayout.jsx` | Final exported SR&C brand logo (`logo.svg`) replacing the starter wave/wordmark SVG |
| `[FAVICON_SVG]` | `client/public/assets/brand/favicon.svg` | Final brand favicon icon |
| `[SELF_HOSTED_FONTS]` | `client/features/public/public.css` | Self-hosted Latin WOFF2 subsets of Source Serif 4 (600, 700) and Inter (400, 600) in `client/public/assets/fonts/` |
| `[CONTACT_EMAIL]` | `client/features/public/ContactPage.jsx` | Official SR&C contact email address (used in error fallback copy once the form is enabled) |
| `[HERO_PHOTO]` & `[HERO_PHOTO_CAPTION]` | `client/features/public/HomePage.jsx`, `client/features/public/publicContent.js` | Approved eye-level SR&C team or community-building photo (`<=120 KB`, WebP + JPEG) + recorded `data-consent-id` |
| `[FOUNDER_NAMES]` | `client/features/public/AboutPage.jsx`, `client/features/public/publicContent.js` | Approved names of the founding couple who started SR&C in 2025 |
| `[FOUNDER_STORY]` | `client/features/public/AboutPage.jsx`, `client/features/public/publicContent.js` | Approved 1–2 short paragraphs on serving in the Solomon Islands and starting SR&C in 2025 |
| `[FOUNDER_PHOTO]` & `[FOUNDER_PHOTO_CAPTION]` | `client/features/public/AboutPage.jsx`, `client/features/public/publicContent.js` | Approved portrait of the founding couple (`4:5`) + recorded `data-consent-id` |
| `[TEAM_PHOTO]` & `[TEAM_PHOTO_CAPTION]` | `client/features/public/AboutPage.jsx`, `client/features/public/publicContent.js` | Approved natural-light group photo of the local Honiara SR&C team (`4:3`) + recorded `data-consent-id` |
| `[EDUCATION_PHOTO]` & `[EDUCATION_PHOTO_CAPTION]` | `client/features/public/AboutPage.jsx`, `client/features/public/publicContent.js` | Approved community education photo (`<=60 KB`) — **mandatory guardian consent record** before publishing any photo of children |
| `[WATER_SHELTER_PHOTO]` & `[WATER_SHELTER_PHOTO_CAPTION]` | `client/features/public/AboutPage.jsx`, `client/features/public/publicContent.js` | Approved WASH tank construction or local crew building photo (`<=60 KB`) + recorded `data-consent-id` |
| `[JOBS_PHOTO]` & `[JOBS_PHOTO_CAPTION]` | `client/features/public/AboutPage.jsx`, `client/features/public/publicContent.js` | Approved block-laying crew or women's café team photo (`<=60 KB`) + recorded `data-consent-id` |

## Non-link "coming soon" slots

- **Accountability (coming soon)** — Footer (`PublicLayout.jsx`) and "How we're run" note (`AboutPage.jsx`)
- **Privacy policy (coming soon)** — Footer (`PublicLayout.jsx`)
