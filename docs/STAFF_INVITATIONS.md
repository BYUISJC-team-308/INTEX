# Admin-approved staff invitations

Prepared December 2, 2026 for the [staff onboarding Trello card](https://trello.com/c/Dv7XszsC). The live board card is in Product Backlog; this branch prepares an implementation for Bryce's admin UI review and Jacob's field-access review. It is not a production activation record.

An existing MFA-verified admin sees **Staff accounts** in the hosted admin workspace. `GET /api/admin/staff` lists current mapped accounts and `POST /api/admin/staff` accepts `{ name, email, role }`, where `role` is `staff` or `admin`. Both requests use the existing staff session; writes also require the session-bound CSRF token and exact HTTPS origin. Anonymous and non-admin callers cannot use either route. There is no public sign-up route.

The server uses Cognito `AdminCreateUser` to email a temporary-password invitation, then adds the user to the existing `field-staff` group. It records the returned Cognito subject in `staff_user`, mapping `staff` to `editor` and `admin` to `admin`, and writes a durable `staff.invite` audit event in the same database transaction. New users must complete Cognito's password change and email MFA before the existing web or field verifier admits them. The group allows field token access; the database role still controls permissions. This feature does not change roles for existing accounts.

## Activation gate

`INTEX_ENABLE_STAFF_INVITES` defaults off. Set it to `true` only after `INTEX_ENABLE_STAFF_AUTH=true`, migration 022, the `field-staff` Cognito group, and a reviewed IAM policy granting the Beanstalk app role **only** `cognito-idp:AdminCreateUser` and `cognito-idp:AdminAddUserToGroup` on the configured user pool. `AGENTS.md` requires Lot's explicit approval for that AWS permission change. No AWS policy is changed by this branch. Verify an invited test account receives email, sets its password and email MFA, signs in to the correct app, and cannot assign its own role. Bryce should review the admin screen and Jacob the field login before enabling production.

If Cognito creates an account but group assignment or the database transaction fails, the user may receive an invitation but cannot access either staff API: the missing database mapping fails closed. The API returns 503. An operator must reconcile that Cognito user before retrying because a duplicate email will return 409. Do not treat a 503 as proof that no Cognito account was created.

API references: [AdminCreateUser](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_AdminCreateUser.html), [AdminAddUserToGroup](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_AdminAddUserToGroup.html).
