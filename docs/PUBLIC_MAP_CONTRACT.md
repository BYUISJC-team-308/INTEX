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
active report-level consent. The projection contains no photos or private report fields. Migration 005 adds
the public copy to the review record. The default deployment still uses the empty response until activation.

## Existing display fields

The public map renderer supports these fields. The review branch uses town titles and dated `activities`.
Optional photo fields remain reserved for the later public media contract.

| Field | Purpose |
| --- | --- |
| `id`, `title`, `pillar`, `summary` | Public identifier and approved descriptive text. No private beneficiary names or notes. |
| `latitude`, `longitude` | Community-level display coordinates derived from a safe public location; never raw field GPS. |
| `status: "approved"`, `visibility: "public"` | Server-verified approval and publication state. |
| `consentGranted: true`, `withdrawnAt: null` | Current consent and withdrawal state for location and description. |
| `locationPrecision: "community"` | Server-confirmed safe granularity. |
| `photoUrl`, `photoConsentGranted: true` | Optional same-origin `/media/public/` photo after separate photo consent and approval. |

The browser applies a defensive display filter, but this cannot protect data already sent over the network. The **server** must query only approved, current-consent records; derive/round or choose safe public coordinates; omit private fields; and remove withdrawn data/photos before returning a response. Never return raw field entry rows and rely on the browser to hide them. Use a versioned integration test proving approval adds a marker while pending, rejected, withdrawn and no-consent entries produce no public response. Add the same test for photos. Do not substitute sample fixtures for this evidence.

## Map behavior and external tiles

The map uses Leaflet and OpenStreetMap standard tiles, shows attribution and loads the current view.
Hovering over a pin shows the town and up to three recent activities. Selecting a pin or a town in the
keyboard-accessible list shows all dated activities for that town.

OpenStreetMap's [tile usage policy](https://operations.osmfoundation.org/policies/tiles/) requires attribution, a browser referrer, normal caching, and no bulk/offline tile downloads. It offers no service guarantee. Before a production launch with meaningful traffic, the team should confirm this service meets its expected usage and switch to an appropriate provider or self-hosted tiles if needed. [Leaflet's stable API reference](https://leafletjs.com/reference-1.9.4.html) documents the map layer behavior.

## Remaining M6 integration

- Bryce M22: review and activate the approved-town read path with Lot. S8 handles withdrawal across stories/photos.
- Jacob M19–M21: provide durable field entries, safe location source, and approved photo data; M23 adds offline reliability evidence.
- Bryce M7: provide business details if business markers are selected.
- Matthew: review the public layout and navigation. Approval-to-map and negative cases passed locally. Final acceptance still needs the deployed workflow and human review.
