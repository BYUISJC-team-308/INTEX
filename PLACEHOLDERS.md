# Public site content still awaiting verification

The current public pages are Home, combined About and Our Work, and Contact. `/our-work` remains a legacy link to the combined page. Published impact totals come only from the approved public overview API; the country figures on About describe the Solomon Islands, not SRCA results.

| Item | Current state | Needed next |
| --- | --- | --- |
| Board and leadership | Founder names and local team context appear on About | Confirm board names, roles, and approved biographies |
| Legal status | About cites the client profile's CT 134 of 2026 | Confirm registration document before presenting it as verified |
| Partners | Current funding context is summarized | Confirm partner names, descriptions, and publication permission |
| Organization photos | Eight optimized organization-supplied photos appear on About with Lot's permission | Record individual consent/guardian details and provide a withdrawal path for each image |
| Project stories | Published, consent-reviewed stories appear when available | Attach pillar relationships and verified project details |
| Results and reports | Only approved dated metrics appear; reports are pending | Connect annual reports and governance documents when supplied |
| Contact | Contact form follows the server's availability gate | Confirm named staff contact and any response-time promise |
| Home media | Home hero supports a progressive looping backdrop video configured via `HERO_VIDEO` in `client/features/public/config.js`; currently falls back cleanly to a navy gradient when files are absent | Drop compressed assets into `client/public/media/` (`hero.webm` 4–9 MB, `hero.mp4` 5–12 MB, `hero-sm.mp4` 1.5–4 MB, `hero-poster.webp` ~60 KB, `hero-poster.jpg` ~90 KB — see `client/public/media/README.md`) and record `[VIDEO_CREDIT]` / usage permission if required |

Do not turn unknown figures, pilot details, or placeholder content into verified claims.
