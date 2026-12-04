# M6 public impact map handoff

The original M6 map shell supplies an interactive Solomon Islands map and an accessible location list. The
default API returns `{"status":"awaiting_approved_reports","asOf":null,"entries":[]}`. Lot owns M6 and
Matthew reviews the public UI.

## Review branch projection

The M22 review branch returns one entry per recognized town through the configured `GET /api/public/map`.
The town key is the public ID. Coordinates and display names come from the server city catalog. Each entry
has an `activities` array containing dated summaries. The optional public summary is reviewed separately
from the private activity and notes. The map uses a report-type label when a reviewer leaves the summary blank.
Reports without a recognized city remain outside the map. The current review revision must be approved.
Pending, rejected, deleted, withdrawn, and missing-photo-consent entries are excluded. A story also needs
active report-level consent. The projection contains no private report fields. It may include one same-origin
photo URL per town after the image and whole report pass adult or guardian publication-consent checks.
Migration 005 adds the public copy to the review record. Production uses this approved-report projection.

## Existing display fields

The public map renderer supports these fields. Town cards use dated activities, project and pillar labels,
and a report count. An approved photo is optional and disappears immediately when its publication consent is withdrawn.

| Field | Purpose |
| --- | --- |
| `id`, `title`, `summary` | Public identifier and approved descriptive text. No private beneficiary names or notes. |
| `reportCount`, `pillars`, `activities[].project` | Reviewed activity context used for totals, filters and location cards. |
| `latitude`, `longitude` | Community-level display coordinates derived from a safe public location; never raw field GPS. |
| `status: "approved"`, `visibility: "public"` | Server-verified approval and publication state. |
| `consentGranted: true`, `withdrawnAt: null` | Current consent and withdrawal state for location and description. |
| `locationPrecision: "community"` | Server-confirmed safe granularity. |
| `photoUrl`, `photoConsentGranted: true` | Optional same-origin `/media/public/` photo after separate photo consent and approval. |

The browser applies a defensive display filter, but this cannot protect data already sent over the network. The **server** must query only approved, current-consent records; derive/round or choose safe public coordinates; omit private fields; and remove withdrawn data/photos before returning a response. Never return raw field entry rows and rely on the browser to hide them. Use a versioned integration test proving approval adds a marker while pending, rejected, withdrawn and no-consent entries produce no public response. Add the same test for photos. Do not substitute sample fixtures for this evidence.

## Map behavior and external tiles

The map uses Leaflet and OpenStreetMap standard tiles, shows attribution and loads the current view.
Pins show the number of verified reports at each town. Selecting a pin or a town in the keyboard-accessible
list opens the same card with approved summaries, dates, project names, program areas and an eligible photo.
Program-area controls filter the pins and list together. The map automatically frames the visible towns.
When an approved report has no eligible photo, the presentation UI may show a program-matched image from
the publishable client photo library. It must carry an **Illustrative** badge and a caption saying it is not
tied to the selected report. This fallback never enters the API, changes verified totals, or replaces the
consent-gated field-report photo route; a report's own eligible photo always takes precedence.

OpenStreetMap's [tile usage policy](https://operations.osmfoundation.org/policies/tiles/) requires attribution, a browser referrer, normal caching, and no bulk/offline tile downloads. It offers no service guarantee. Before a production launch with meaningful traffic, the team should confirm this service meets its expected usage and switch to an appropriate provider or self-hosted tiles if needed. [Leaflet's stable API reference](https://leafletjs.com/reference-1.9.4.html) documents the map layer behavior.

## Ongoing M6 operations

- Admin reviewers keep the map current by approving reports with a recognized town and a reviewed public summary.
- Photos require both whole-report and per-photo publication consent; minors also require guardian consent.
- S8 withdrawal handling removes affected reports and photos from the next public response.
- Matthew reviews the public layout and navigation after significant map changes.
