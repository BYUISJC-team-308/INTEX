# M11 staff access boundary (preparation)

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

Source/access note: the Trello connector could not open this board's live M11 card during this pass; Lot's November 30 workflow identifies M11 as his sprint card. Recheck live members/list before updating the card. This proposal does not change a teammate's schema or commit to an auth provider.
