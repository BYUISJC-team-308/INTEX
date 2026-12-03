# M25 security boundary and threat model

Updated December 2, 2026 against GitHub main at 2594a60, the live M25 Trello card, and Oregon production. Bryce reviews this model before M25 is Done.

## Assets and trust boundaries

- Protect staff identity and MFA factors, sessions, roles, CRM and beneficiary records, consent, database credentials, and audit history.
- Treat browsers, field devices, and public forms as untrusted. The server verifies identity and roles before protected reads, writes, exports, review, and publication.
- Keep PostgreSQL private to the server. Browsers and Android clients use HTTPS APIs. GitHub Actions, Beanstalk, RDS, Secrets Manager, Cognito, and email delivery are separate privileged boundaries.

## Current controls and open evidence

| Threat | Current control and evidence | Remaining acceptance |
| --- | --- | --- |
| Anonymous or forged staff access | Cognito password and email MFA precede a server-side session and PostgreSQL role check. On December 2, signed-in Admin loaded CRM. Signed-out GET contacts, POST export, and a forged-role PATCH contact each returned HTTP 401. | Test expired/revoked sessions and live viewer/editor/admin role denials; Bryce reviews the role matrix. |
| Untraceable CRM edits or exports | Migration 022 extends the durable JSON audit table. Oregon has audit_event_id, actor_id, and outcome columns. A fictional contact create, profile edit, and CSV export produced crm.contact_create, crm.contact_update, and crm.export rows; the edit persisted. | Merge/deploy this change's coverage for older CRM write routes, verify it live, and get Bryce review. |
| Sensitive audit content or lost audit writes | The event builder allows bounded IDs, action, surface, target, outcome, and time, without request bodies or tokens. Mutation and audit share a PostgreSQL transaction. | Review audit retention and read access; inspect a sanitized production sample. |
| Interception or wrong origin | The Oregon ALB serves the class domain over HTTPS with HTTP-to-HTTPS redirect; staff cookies are Secure and host-scoped. | Recheck certificate, redirect, and cookies after infrastructure changes. |
| Credential exposure | RDS credentials are supplied to the Beanstalk process through managed environment secrets, not to clients. | Confirm least-privilege app-role grants and rotation procedure in R16; never print credentials. |
| Public/private data mix-up | Public routes use approved-only and consent-aware reads. | S12/M6 owners verify live approval, withdrawal, and location transitions. |
| Lost or duplicate field reports | The mobile POST route checks a Cognito token and report ID; unsigned POST is denied. | Jacob and Bryce verify migration 020, authenticated save, database readback, and offline retry under M20. |
| Inquiry abuse | Public intake validates input and uses shared rate limits and retry keys. | S6/R9 owners retain live abuse and duplicate evidence. |

## Audit contract and failure behavior

server/lib/audit-event.js creates an allowlisted event with time, request ID, verified actor, admin/field surface, action, target, and allowed/denied outcome. Migration 022 keeps the JSON event and adds generated indexed columns. CRM maintenance, site content, story, and field-review writers already commit mutation and audit together. This change applies the same transaction rule to older CRM assignment/status, note, draft, additional-contact, and response routes. A failed audit insert rolls the mutation back; a rejected or no-op mutation does not claim a successful edit event.

Anonymous requests fail before data access. Durable denied-attempt logging needs a separate retention and abuse decision before adding database writes for every hostile request.

## Verification record and completion gate

- December 2 Oregon readback found migration 022 columns. The previous two audit rows were staff.invite. The M25 fictional contact (supporter_id=4) added create and update rows, and the CSV action added an export row. Its edited name persisted. No email was sent.
- Signed-out live GET contacts, POST export, and forged-role PATCH contact returned HTTP 401. A signed-in Admin made the test edit and export.
- The local CRM audit route test covers six newly audited write paths, viewer denial, and rollback on audit failure. It is not a deployed test of those paths.
- Keep M25 In progress until this change is merged and deployed, new audit actions are checked live, expired-session and role denials are demonstrated, and Bryce reviews the evidence. Record the PR, deployed commit, and reviewer on Trello.
