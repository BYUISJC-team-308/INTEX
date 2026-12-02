# M11 staff access boundary (preparation)

## Local staff rehearsal

The review branch offers a loopback-only sign-in rehearsal with fictional Staff and Admin accounts.
The default server still does not activate staff authentication. The rehearsal uses PostgreSQL, a random
password and an independent authenticator key per account, a short password-to-code challenge, and a
revocable 30-minute session. Protected writes require JSON and an exact matching origin.
The browser receives an HttpOnly, SameSite=Strict cookie. The host check and non-production launcher
limit this HTTP setup to loopback.

1. Create an empty local PostgreSQL database named `intex_staff_rehearsal`. Apply **only the schema
   portion** of the reviewed IS 402 setup (before `-- 5. SEED DATA`, ending with `COMMIT;`) to it.
2. Apply migrations 001–016 and then `db/fixtures/staff-rehearsal.sql` to that database. This last file
   provisions fictional identities, project data and a sample university milestone. Then apply
   `db/fixtures/crm-rehearsal.sql` to practice with six fictional contacts and seven inquiries.
   The CRM fixture can be applied again without duplicating its original rows or reverting staff edits.
   On a fresh load, Demo Donor has a recent inquiry and an overdue one under the same contact.
   Filter for **Donor + Education + New + Unassigned** to find the contact, open its inquiry history,
   and mark the overdue inquiry responded. Use the editor account to try the workflow and the admin
   account to export. Sample addresses use `example.test` and the fixture sends no mail.
3. Run `npm run build`. Point `INTEX_REHEARSAL_DATABASE_URL` at the disposable database on
   `127.0.0.1`. Run `node scripts/staff-rehearsal.js` and open
   `http://127.0.0.1:4189/admin`. Use `INTEX_REHEARSAL_PORT` for a different local port.
4. Open the private local sign-in instructions path printed by the launcher. Add the matching time-based
   key to an authenticator app for each account. Choose the account, enter its password, then its
   six-digit code. Use **Switch account** to revoke the current session and sign in as the other account.
   A restart generates fresh credentials and a new private file. Remove stale credential files after use.

For a short local demo without an authenticator app, set `INTEX_REHEARSAL_CODE` to a six-digit value
when launching the rehearsal. Both fictional accounts use that value after password verification.
In fixed-code mode, `INTEX_REHEARSAL_PASSWORD` can set one temporary password for both accounts.
Leave both variables unset to use random passwords and time-based codes.

The field review, CRM and university routes use the server session and existing staff role guards.
Website Content uses the verified role for its browser preview workflow. Its drafts and publishing
still use browser storage. Local MFA follows [RFC 6238](https://www.rfc-editor.org/rfc/rfc6238.html).

For production, the proposed direction is [Cognito with required TOTP MFA](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-settings-mfa-totp.html).
The local rehearsal does not configure Cognito, issue invitations or activate production routes.
Production verification still includes identity-to-staff mapping, role changes and revocation,
end-to-end HTTPS, secure cookies, invitation/recovery, and Lot's review.

## Original role boundary

Prepared November 30, 2026 for [M11](https://trello.com/c/TUpR0jPX). The released brief requires staff login, MFA, and admin/editor/viewer roles. This branch supplies an isolated Express authorization helper and negative tests. **It does not implement login, MFA, persistent sessions, or an authenticated staff endpoint.** `/api/admin/*` and `/api/field/*` remain closed with HTTP 503 until the real identity adapter is integrated.

## Proposed handoff

- A server-side authentication adapter verifies the session against its trusted store on every request, including expiration and revocation. It verifies MFA completion for that session, then calls `setVerifiedStaff(res, { staffId, role, sessionActive: true, mfaComplete: true })`. Never derive these values directly from request headers, body fields, or unverified client claims.
- Protected routes use `requireStaffRoles(...)`, which denies requests without that verified principal and returns `Cache-Control: no-store`. A role check is necessary but not sufficient for record-level permissions, consent, assignment, or auditing.
- Proposed starting matrix: admin/editor/viewer may read permitted staff records; admin/editor may edit CRM and draft content; editor/admin may publish after the required review; only admin may export CRM data or manage staff access. Field submission rights and any separate field-worker role are **unresolved** with Bryce and Jacob; do not infer them from the generic matrix.
- Bryce's R6/R7 model and Jacob's R8 SQL must provide stable staff IDs and server-owned role data. Agree session storage, MFA enrollment/recovery, password or identity provider, idle/absolute expiry, logout/revocation, and audit event identifiers before opening routes. The current CloudFront viewer HTTPS address still reaches Beanstalk over HTTP; do not put staff credentials into production until the full transport path is secured and verified.
- If cookie sessions are chosen, use HTTPS-only, `Secure`, `HttpOnly`, explicit `SameSite`, and CSRF protection appropriate to the chosen flow. Do not store session tokens in `localStorage`. These are design requirements to verify when the adapter exists, not controls delivered by this PR. See [OWASP session guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) and [deny-by-default authorization guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html).

## Acceptance still needed

1. Implement real login and MFA with server-verified, revocable sessions and the agreed staff schema. Exercise anonymous, expired, MFA-incomplete and forged-role requests against actual admin and field routes.
2. Have Bryce and Jacob wire their real actions through agreed route-specific and record-specific policy. Test viewer edit/export denials, editor and admin allowed actions, actor-bearing audit events, logout and session revocation.
3. Verify secure cookies, CSRF protection and the complete HTTPS path before production staff sign-in. A helper test or UI-only login is not M11 acceptance evidence.

Source/access note: The live Intex 3-08 Trello board showed M11 assigned to Lot in In progress on December 1, with Bryce as reviewer. This proposal does not change a teammate's schema or commit to an auth provider.
