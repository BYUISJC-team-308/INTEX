# M6 public impact map handoff

November 30, 2026. M6 is Lot's live Sprint Backlog card; Matthew reviews the public UI. This PR supplies an interactive Solomon Islands map shell, an accessible location list, and an empty public API response. It does **not** contain real SRCA project/business locations or photos. The current API returns `{"status":"awaiting_approved_reports","asOf":null,"entries":[]}`.

## Proposed approved entry shape

The public map UI is ready to display an array of entries with the following fields. Bryce and Jacob must agree the final field names and server-side projection after R6/R7/R8 and M22. These names are a draft interface, not a migration or accepted schema.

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

The map uses Leaflet 1.9.4 and OpenStreetMap standard tiles, loads only the current human-viewed area, shows attribution, and has no offline/prefetch feature. The location list provides a keyboard-accessible alternative to markers. Mouse-wheel zoom is disabled to avoid trapping page scrolling; on-map controls remain available. The current empty state is intentional.

OpenStreetMap's [tile usage policy](https://operations.osmfoundation.org/policies/tiles/) requires attribution, a browser referrer, normal caching, and no bulk/offline tile downloads. It offers no service guarantee. Before a production launch with meaningful traffic, the team should confirm this service meets its expected usage and switch to an appropriate provider or self-hosted tiles if needed. [Leaflet's stable API reference](https://leafletjs.com/reference-1.9.4.html) documents the map layer behavior.

## Remaining M6 integration

- Bryce M22: publish approved-only entries and supply consent/withdrawal semantics; S8 handles withdrawal across stories/photos.
- Jacob M19–M21: provide durable field entries, safe location source, and approved photo data; M23 adds offline reliability evidence.
- Bryce M7: provide business details if business markers are selected.
- Matthew: review the map's public layout and navigation. Final acceptance needs a real approval-to-map test and explicit negative cases; this shell is preparation only.
