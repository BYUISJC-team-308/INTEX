# Public Site Image & Graphic Credits

Every photograph and graphic used on the Solomon Rise & Care Association (`SR and C`) public site is audited and tracked below. The public `/credits` page renders from the matching registry in `client/features/public/imageCredits.js`, and the runtime consent gate lives in `server/lib/photo-library.js`.

| File name | Page used on | Title | Source | Date added | Consent status | Location & edits |
| --- | --- | --- | --- | --- | --- | --- |
| `client/public/assets/home/hero-outdoor-group.jpg` | Home (hero backdrop) | Outdoor community group under coastal tree by the ocean | SR and C (client-provided) | 2026-12-03 | `confirmed` (client/team-approved for Home; keep written guardian consent on file) | Solomon Islands · 1024×768 JPEG (278 KB); focal `center 60%` & directional navy scrim |
| `client/public/assets/home/village-group.jpg` | Home (beside locked intro) | Village families outside thatched leaf house | SR and C (client-provided) | 2026-12-03 | `confirmed` (client/team-approved for Home; keep written guardian consent on file) | Solomon Islands · 1024×768 JPEG (294 KB); exact 4:3 crop, focal `center 50%` |
| `client/public/assets/home/mother-boardwalk.jpg`, `hammock-children.jpg`, `shoreline-children.jpg` | Home (pillar thumbnails & wide photo band) | Mother carrying child on wooden walkway; three smiling children in blue hammock; children on dark-sand shoreline | SR and C (client-provided) | 2026-12-03 | `confirmed` (client/team-approved for Home; keep written guardian consent on file) | Solomon Islands · 768×1024 & 1024×768 JPEGs; people-focused focal crops (`center 25%`, `center 36%`, `center 45%`) |
| `client/public/assets/about/team.webp` | About (title card — untouched) | Honiara office team portrait | SR and C (client-provided) | 2026-12-02 | `confirmed` (adult portrait; written follow-up logged) | Honiara, Solomon Islands · 1000×750 WebP (98 KB) |
| `client/public/assets/about/islands.webp` | Home (beside locked intro) & About (context) | Coastal homes and wooden jetty along a green Solomon Islands shoreline | SR and C (client-provided) | 2026-12-02 | `not_required` (no identifiable people) | Solomon Islands shoreline · 1000×750 WebP (109 KB) |
| `client/public/assets/banners/wash-tank-884.webp` (+ `800w` WebP/JPEG) | Home (Clean water pillar), About (`#sr-people` water-tank photo), Updates sample post, Admin library | Local crew framing around a home rainwater tank | SR and C (client-provided) | 2026-12-03 | `confirmed` (adult crew; written follow-up logged) | Honiara area, Solomon Islands · 884×620 & 800w WebP/JPEG (74–148 KB); focal `center 45%` |
| `client/public/assets/banners/block-crew-884.webp` (+ `800w` WebP/JPEG) | Home (wide photo band before closing CTA) & Admin library | Local crew laying a concrete block foundation wall | SR and C (client-provided) | 2026-12-03 | `confirmed` (adult crew; written follow-up logged) | Honiara area, Solomon Islands · 884×620 & 800w WebP/JPEG (198–282 KB); focal `center 45%` |
| `client/public/assets/banners/businesses-cafe-844.webp` (+ `800w` WebP/JPEG) | Home (Education pillar), About (Education), Businesses banner, Updates sample post | Local team meeting around a wooden café table in Honiara | SR and C (client-provided) | 2026-12-03 | `confirmed` (adult team; written follow-up logged) | Honiara, Solomon Islands · 844×540 & 800w WebP/JPEG (104–185 KB); focal `center 42%` |
| `client/public/assets/about/jobs.webp` | Home (Job creation pillar) & About (Job creation) | Adults seated around a table in a small business training class | SR and C (client-provided) | 2026-12-02 | `confirmed` (adult workshop; written follow-up logged) | Honiara, Solomon Islands · 1000×750 WebP (68 KB); focal `center 45%` |
| `client/public/assets/about/water.webp` | About (Clean water & shelter pillar) | Installed beige home rainwater tank on a concrete block pad | SR and C (client-provided) | 2026-12-02 | `not_required` (no identifiable people) | Honiara area, Solomon Islands · 750×1000 WebP (70 KB); 4:3 crop, focal `center 60%` |
| `client/public/assets/about/home-before.webp`, `home-after.webp` | About (Clean water & shelter before/after pair) | Exterior of a home needing repairs and a completed home repair | SR and C (client-provided) | 2026-12-02 | `not_required` (no identifiable people) | Honiara area, Solomon Islands · 1000×750 WebP (67–89 KB each); uniform 4:3 crop |
| `client/public/assets/about/founders.webp`, `education.webp` | **Admin library only — NOT published publicly** | Community group with children beside water tank; classroom activity with uniformed schoolchildren | SR and C (client-provided) | 2026-12-02 | **`pending` — Guardian consent not recorded** | Solomon Islands · Blocked from public rendering until guardian consent is recorded in `docs/PHOTO_CONSENT.md` or Admin |
| Inline SVG (`SolomonArchipelagoGraphic`) | University Project Board (`/university-projects`) | Simplified line-art map of the Solomon Islands archipelago with five stars | BYU Team 308 (Natural Earth public-domain terms) | 2026-12-03 | `not_required` (Public Domain / CC0) | Original inline SVG (<4 KB) |
| Inline SVG (`BrandWatermarkGraphic`) | Contact, Updates, Privacy, Accountability, Photo Credits | Navy gradient with faint blossom-and-star watermark | BYU Team 308 (repository asset) | 2026-12-03 | `not_required` (brand graphic) | Original inline SVG (<2 KB) |

## Awaiting team originals (`client/public/assets/images/originals/`)

The following client files named by the team were not yet present in `client/public/assets/images/originals/` during this pass and can be swapped in via Admin once provided and consent-verified:
- Outdoor group shot (for Home hero; currently using verified Honiara team portrait `team.webp` as interim hero)
- `8953`, `education 1`, `education 2`, `home construction`, `EC24BE1`, `water tank 2`

## Excluded & non-production assets

- `children-community.jpg` (from `SRC_slide_photos.zip`) — excluded from the repository (identifiable children without recorded guardian consent).
- `client/public/assets/stories/demo-covers.jpg` — localhost-only fictional demo cover sprite (never served on production).
