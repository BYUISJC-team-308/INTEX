# Security boundary and threat model (M25 draft)

Reviewed against the current repository and the November 30 M25 Trello card. This is a starting design and negative-test record, **not** evidence that staff sign-in, MFA, audit logging or origin HTTPS are complete. The public class hostname and viewer redirect were verified separately on November 30. Bryce should review it with the admin workflows; Jacob should use the same staff boundary for the field app.

## Assets and trust boundaries

- Staff accounts, sessions, MFA factors, roles, beneficiary information, donor/contact records, location/photo consent, published impact data, database credentials and audit history require protection.
- Browser and field-device inputs are untrusted. Server routes enforce access before any database read/write, export, approval or publication. Hiding a button in React is not authorization.
- Public APIs must expose only approved, consent-appropriate records and safe location granularity. Pending, rejected or withdrawn entries must be excluded at the query boundary.
- GitHub Actions can deploy on reviewed `main` merges through a scoped AWS role. Production AWS, RDS, Secrets Manager and account permissions are separate privileged boundaries.
- External email or AI providers, if adopted, receive only approved/allowlisted data. Their integrations remain out of scope until selected and reviewed.

## Current controls and gaps

| Threat | Current control | Required evidence before M25 is done |
| --- | --- | --- |
| Anonymous or forged-role staff/field access | `/api/admin/*` and `/api/field/*` return 503 with `Cache-Control: no-store` for all methods; no client-supplied role is trusted | M11 real server-side session and MFA; tests for anonymous, expired session, MFA-incomplete, wrong role and allowed role on actual routes. |
| Unapproved/private data appears publicly | Public overview has an explicit empty response; no product-table query yet | Approved-only and consent/withdrawal query tests using real status transitions, including negative cases. |
| Untraceable edits, exports or approvals | No real mutation/export endpoint or audit store exists yet | Bryce's M14/S5 and publishing/review actions pass actor, action, target and outcome to durable audit logging; test both success and denied attempts. |
| Credential exposure | RDS master secret is managed by AWS; source code has no committed production secret | Verify least-privilege app DB user, secret access and rotation/incident procedure without logging secret values. |
| Interception or wrong origin | `intex.3-08.is404.net` has a valid CloudFront viewer certificate and verified HTTP-to-HTTPS redirect, but CloudFront still contacts the Beanstalk origin over HTTP | Migrate to a compliant VPC and ALB, attach the regional certificate, enforce origin HTTPS, and verify the end-to-end path before staff credentials or sensitive data are used. Protect cookies and credentials only over HTTPS. |
| Lost or duplicated field records | Field API is closed; no offline sync yet | Jacob tests durable local drafts, idempotent retry, conflicts, consent withdrawal and 10 photo reports after reconnection. |
| Excessive public inquiry traffic | No live inquiry endpoint yet | S6 input validation, rate control, deduplication and safe error behavior on the actual endpoint. |

## Shared guard and audit contract to agree

This is a proposed integration contract, pending the R6/R7 user-role model and R8 SQL. Lot supplies a server-side identity/authorization boundary; Bryce and Jacob wire their routes into it. Every protected route must deny by default. Authentication establishes a server-verified staff ID and MFA-complete session; role checks use server-owned role data, never a request body or header. Authorization is action-specific so a viewer cannot edit, export or publish. The team should agree the exact role matrix before opening any route.

For each sensitive operation, record a durable audit event with timestamp, request/correlation ID, server-verified actor ID, action, target type and ID, outcome (allowed/denied), and source context. Do not store passwords, tokens, message bodies, beneficiary personal information or raw photos in audit events. Tie denied attempts to a verified actor when present, otherwise a safe anonymous identifier. Define retention and access before production use. Bryce's edit/export/review endpoints must provide the target and outcome; Jacob's field mutations use the same pattern. Audit failure behavior must be decided and tested before mutations open.

`server/lib/audit-event.js` now builds a bounded, allowlisted-shape record for that handoff. Callers supply a server-generated request ID and a verified staff ID for allowed actions; anonymous denied attempts keep `actorId: null`. `surface` is `admin` or `field`, and `action` uses a stable token such as `crm.contacts.export`. The builder drops extra fields, rejects email-shaped IDs, and stores no request body or token. It does **not** verify the caller, write to PostgreSQL, define retention, or integrate with Bryce's and Jacob's endpoints. Before those endpoints open, agree the action names and target IDs, implement a durable append-only writer, test denied and successful paths, and decide whether a failed audit write blocks a sensitive mutation.

## Verification and remaining gates

- Current automated tests prove the closed API boundary for GET, POST, PUT and DELETE, including a forged role header; these are foundation regression tests, not real login tests.
- M11 is currently in Sprint Backlog; its real MFA/session/role integration is still needed for M25 acceptance. Agree the model with Bryce R6/R7 and Jacob R8 before choosing database-backed session details.
- The class custom URL, certificate and viewer redirect are verified, but R12's compliant VPC/ALB and origin HTTPS are still needed for the full IS 404 infrastructure path. The class domain is instructor-owned, not SRCA-owned. Production changes require authorized AWS access and a documented impact.
- Finish tests on actual Bryce/Jacob routes and review this short model with Bryce before marking M25 complete. Record the specific PRs, test run, deployed URL, audit examples and reviewer in the card handoff.
