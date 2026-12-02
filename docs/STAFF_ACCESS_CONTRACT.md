# M11 staff access boundary (preparation)

## December 1 Cognito callback preparation

The optional login router uses one-time PostgreSQL OAuth state, PKCE, a nonce, verified Cognito tokens, and an explicit TOTP enrollment check before calling the existing revocable session issuer. It remains unmounted. The AWS pool/client/domain settings and deployment handoff are in [COGNITO_STAFF_SETUP](COGNITO_STAFF_SETUP.md). No user or access grant was created.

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
