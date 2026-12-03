# Public site content still awaiting verification

The current public pages are Home, combined About and Our Work, Our Businesses (`/businesses`), University Project Board (`/university-projects`), and Contact. `/our-work` remains a legacy link to the combined page. Published impact totals come only from the approved public overview API; the country figures on About describe the Solomon Islands, not SRCA results.

| Item | Current state | Needed next |
| --- | --- | --- |
| Board and leadership | Founder names and local team context appear on About | Confirm board names, roles, and approved biographies |
| Legal status | About cites the client profile's CT 134 of 2026 | Confirm registration document before presenting it as verified |
| Partners | Current funding context is summarized | Confirm partner names, descriptions, and publication permission |
| Organization photos | Eight optimized organization-supplied photos appear on About with Lot's permission, plus the SR&C café team photo (`businesses-cafe-844.webp`/`.jpg`) on Our Businesses (`children-community` excluded) | Record individual consent/guardian details and provide a withdrawal path for each image |
| Contact & Credits page banners (brand fallback) | `/contact` and `/credits` use the intentional navy-to-blue gradient with a faint hibiscus-and-star watermark (`PageBanner` `graphic="brand-watermark"`) instead of an unverified stock photo | Optionally swap in a verified CC0 / Public Domain / CC BY Solomon Islands shoreline photograph (>= 1600px, WebP + JPEG) and add its credit row to `docs/IMAGE_CREDITS.md` and `client/features/public/imageCredits.js` |
| Project stories | Published, consent-reviewed stories appear when available | Attach pillar relationships and verified project details |
| Results and reports | Only approved dated metrics appear; reports are pending | Connect annual reports and governance documents when supplied |
| Contact | Contact form follows the server's availability gate | Confirm named staff contact and any response-time promise |
| Home media | Home hero uses a 3-tier fallback configured via `HERO_VIDEO` in `client/features/public/config.js`: progressive looping video → `/assets/about/islands.webp` still-image fallback → navy gradient error catch | Drop compressed video files into `client/public/media/` (`hero.webm` 4–9 MB, `hero.mp4` 5–12 MB, `hero-sm.mp4` 1.5–4 MB) and optional video-matched `hero-poster.webp` (~60 KB) / `hero-poster.jpg` (~90 KB — see `client/public/media/README.md`), and record `[VIDEO_CREDIT]` / usage permission if required |
| Business start dates, headcounts & financials (`[BUSINESS_PHOTO_*]`) | Seeded 3 pilot/exploratory businesses (`cafe-shave-ice`, `farming-and-gardens`, `her-project`) with `null` for start dates, employees, and financials; HER Project labeled `In exploration` | Confirm launch dates, headcounts with as-of dates, locations, consented workplace photos (`data-consent-id`), and approved monthly revenue/cost reporting with Honiara staff |
| University Project Board real problems (`is_sample = true`) | Three clearly labeled `"Sample project"` records seed non-production demos only and are excluded from production | **Replace with real SR&C-approved problems before launch** |
| University Project Board terms (`[FUNDING_RANGE]`, `[APPLICATION_DEADLINE]`, `[SR_C_SUPPORT_PLACEHOLDER]`, `[MILESTONES_OUTLINE_PLACEHOLDER]`, `[APPLICATION_RESPONSE_TIME]`) | Explicit bracketed placeholders on `/university-projects`, `/university-projects/:slug`, and `/university-projects/apply` | Confirm realistic SBD funding ranges, application deadlines, per-project SR&C support/milestones, and expected review response window with SR&C |

Do not turn unknown figures, pilot details, or placeholder content into verified claims.
