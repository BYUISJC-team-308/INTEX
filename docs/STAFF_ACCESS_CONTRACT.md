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
3. Use the [Bryce review branch](https://github.com/BYUISJC-team-308/INTEX/tree/feature/bryce-sprint-followup)
   for the local launcher. Run `npm run build` there. Point `INTEX_REHEARSAL_DATABASE_URL` at the disposable
   database on `127.0.0.1`. Run `node scripts/staff-rehearsal.js` and open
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

### Team-only CRM walkthrough

This rehearsal needs no SRCA staff, client records, email domain or outbound messages. Work only in
the disposable `intex_staff_rehearsal` database. Bryce's fictional Staff and Admin accounts are local
test roles, not individual identities for the four team members. Pass the local machine to the next
tester and sign out between roles; do not share the generated access file or expose the loopback app.

1. Matthew submits a fictional inquiry through the local public form using an `example.test` address.
   Confirm the form acknowledges the submission once and a repeat submission with the same retry key
   does not create another inquiry. This tests intake, not email delivery.
2. Bryce signs in as Staff, opens CRM, finds the contact, assigns an owner, changes status, records a
   note, and marks the first human response. Check that the inquiry history and due date remain visible.
3. Jacob checks the preloaded overdue donor inquiry, filters by type, pillar, status and owner, and
   confirms that logging a response removes its overdue state. Use the Staff role for edits.
4. Lot signs in as Staff and confirms CSV export is denied. Sign out, use Admin, export the fictional
   contacts, and check that an audit event was stored. Never put the rehearsal CSV in a shared client
   folder. Verify that anonymous CRM requests are denied.

Record each result, the tester, and any defect on the team's active Trello card. The shared site
requires named team accounts, verified HTTPS end to end, reviewed migrations and explicit role grants
before the same workflow can be tested there. The fictional local accounts cannot log in to Cognito.

For production, Lot chose [Cognito with required email MFA](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-settings-mfa-sms-email-message.html) for invited staff on December 2. This replaces the earlier TOTP rollout plan; the local rehearsal remains TOTP-based.
The local rehearsal does not configure Cognito, issue invitations or activate production routes.
Production verification still includes identity-to-staff mapping, role changes and revocation,
end-to-end HTTPS, secure cookies, invitation/recovery, and Lot's review.

## December 1 Cognito callback preparation

The optional login router uses one-time PostgreSQL OAuth state, PKCE, a nonce, verified Cognito tokens, and checks for completed password-plus-email MFA before calling the existing revocable session issuer. It remains unmounted. The AWS pool/client/domain settings and deployment handoff are in [COGNITO_STAFF_SETUP](COGNITO_STAFF_SETUP.md). No user or access grant was created.

## December 1 revocable session slice

The optional `createStaffSessionRouter({ pool, store, origin, csrfSecret })` provides `GET /session` to return the database-backed application role and a session-bound CSRF token, and `POST /logout` to revoke that token and clear the cookie. Both require the trusted session/role adapter; logout additionally requires the configured HTTPS origin and CSRF header. It is **not mounted** by the default app. The eventual Cognito callback must issue the cookie only after verified MFA and staff mapping, then mount this router through an explicit production configuration after full transport verification.

Migration `013_staff_sessions.sql` stores only a SHA-256 hash of each 256-bit random bearer token, the verified `auth_subject`, MFA completion time, expiry, and revocation time. `createStaffSessionStore(pool)` issues a session only for an existing staff subject with an explicit application access role after a trusted provider has confirmed an active MFA-complete identity. It expires after eight hours; logout can revoke it immediately. The `__Host-intex_staff` cookie is `Secure`, `HttpOnly`, `SameSite=Strict`, and scoped to `/`. Duplicate or malformed cookie values are rejected.

`createStaffSessionIdentityVerifier(store)` can feed the existing database role adapter for read requests. Write requests remain denied unless an exact HTTPS origin and strong CSRF secret are configured; then the request must supply the matching `Origin` and `X-CSRF-Token` HMAC for its opaque session cookie. A future authenticated same-origin session endpoint must deliver that token to the UI. There is no public issuance, login, callback, or logout route yet, and no production route uses this store. The issuer must never accept a client-asserted MFA flag or subject. Cognito token verification, MFA configuration, origin HTTPS, login/logout endpoints, and audited access grants remain required before enabling staff access.

## December 1 role mapping slice

The shared IS 402 setup script defines `staff_user.staff_role` as an operational job title (for example, Field Officer), not an application permission. Migration `012_staff_access_role.sql` adds a separate nullable `access_role` restricted to admin/editor/viewer. Existing staff receive no access automatically. `createStaffIdentityAdapter(pool, verifyIdentity)` accepts only a trusted server-side identity result with an active, MFA-complete session, looks up `auth_subject` and the current access role in PostgreSQL for every request, and attaches the verified principal used by route guards. Missing mapping/role is denied; verification or database failure keeps access closed. No public request field or header grants a role.

This adapter is an integration seam, not a login implementation. The future identity provider must verify a real session and MFA before returning a subject; an unverified token decode is insufficient. The recommended provider is a Cognito user pool with required MFA and authorization code + PKCE, followed by a server-managed session. Cognito resources, token handling, login/callback/logout, revocation, CSRF, audit records, and secure origin HTTPS are still outstanding. No production route uses this adapter yet.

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
