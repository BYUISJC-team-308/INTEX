# Public Site Placeholders Inventory

Every unresolved fact, asset, or URL on the Solomon Rise & Care Association public site uses a bracketed `[ALL_CAPS]` token and the `.placeholder` visual pattern so nothing unfinished appears fake. Search for `[` across `client/` to audit remaining items before launch.

| Token | File(s) | What real content or asset is needed |
| --- | --- | --- |
| `[BRAND_LOGO_SVG]` | `client/public/assets/brand/logo.svg`, `client/features/public/PublicLayout.jsx` | Final exported SR&C brand logo (`logo.svg`) replacing the starter wave/wordmark SVG |
| `[FAVICON_SVG]` | `client/public/assets/brand/favicon.svg` | Final brand favicon icon |
| `[SELF_HOSTED_FONTS]` | `client/features/public/public.css` | Self-hosted Latin WOFF2 subsets of Source Serif 4 (600, 700) and Inter (400, 600) in `client/public/assets/fonts/` |
| `[CANONICAL_DOMAIN]` | `client/index.html`, `client/public/robots.txt`, `client/public/sitemap.xml` | Production custom HTTPS domain once DNS and TLS are configured |
| `[CONTACT_NAME]` | `client/features/public/ContactPage.jsx` | Named human contact for public inquiries |
| `[CONTACT_ROLE]` | `client/features/public/ContactPage.jsx` | Role/title of the named contact |
| `[CONTACT_EMAIL]` | `client/features/public/PublicLayout.jsx`, `client/features/public/ContactPage.jsx` | Official SR&C contact email address |
| `[RESPONSE_TIME_PLACEHOLDER]` | `client/features/public/ContactPage.jsx` | Realistic team response window (only fill in once confirmed with Honiara team) |
| `[HERO_PHOTO]` & `[HERO_PHOTO_CAPTION]` | `client/features/public/HomePage.jsx` | Approved eye-level SR&C team or community-building photo (`<=120 KB`, WebP + JPEG) + recorded `data-consent-id` |
| `[FOUNDER_NAMES]` | `client/features/public/AboutPage.jsx` | Approved names of the founding couple who started SR&C in 2025 |
| `[FOUNDER_BIO_PARAGRAPH]` | `client/features/public/AboutPage.jsx` | Approved 1–2 paragraph founder story (mission service, what they saw, why they started SR&C in 2025) |
| `[FOUNDER_PHOTO]` & `[FOUNDER_PHOTO_CAPTION]` | `client/features/public/AboutPage.jsx` | Approved portrait of the founding couple (`4:5`) + recorded `data-consent-id` |
| `[EDUCATION_PHOTO]` & `[EDUCATION_PHOTO_CAPTION]` | `client/features/public/OurWorkPage.jsx` | Approved community education photo (`<=60 KB`) — **mandatory guardian consent record** before publishing any photo of children |
| `[EDUCATION_STORY]` | `client/features/public/OurWorkPage.jsx` | Consent-verified story from a supported student or family |
| `[WATER_SHELTER_PHOTO]` & `[WATER_SHELTER_PHOTO_CAPTION]` | `client/features/public/OurWorkPage.jsx` | Approved WASH tank construction or local crew building photo (`<=60 KB`) + recorded `data-consent-id` |
| `[WATER_SHELTER_STORY]` | `client/features/public/OurWorkPage.jsx` | Consent-verified story from a household or local crew member |
| `[JOBS_PHOTO]` & `[JOBS_PHOTO_CAPTION]` | `client/features/public/OurWorkPage.jsx` | Approved block-laying crew or women's café team photo (`<=60 KB`) + recorded `data-consent-id` |
| `[JOBS_STORY]` | `client/features/public/OurWorkPage.jsx` | Consent-verified story from an SR&C employee or pilot team member |

## Non-link "coming soon" slots

- **Accountability (coming soon)** — Footer (`PublicLayout.jsx`) and Transparency commitments (`AboutPage.jsx`)
- **Governance documents (coming soon)** — Transparency commitments (`AboutPage.jsx`)
- **Privacy policy (coming soon)** — Footer (`PublicLayout.jsx`) and Contact privacy notice (`ContactPage.jsx`)
- **Impact map (coming soon)** — Footer (`PublicLayout.jsx`), ready to link once `feature/m6-impact-map-shell` merges
