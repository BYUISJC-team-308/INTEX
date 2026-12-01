# Status

The starter app and GitHub Actions workflow are on main. A three-area PERN foundation is prepared: public, staff admin, and mobile field routes; separate Express route modules; an empty public overview contract; and fail-closed staff and field API boundaries. AWS resources for INTeX have been created in us-west-2: a separate single-instance Elastic Beanstalk environment, private PostgreSQL 18 RDS instance, dedicated security groups and instance role, managed database secret, and a GitHub OIDC deployment role restricted to this repository's main branch. The existing monthly AWS budget is $15; this is an alert, not a spending cap.

Next: review and merge the foundation PR, then verify the deployed `/`, `/admin`, `/field`, and health endpoints. Build actual staff authentication with MFA and roles before opening staff or field APIs. Complete the normalized schema/ERD, approved-results query, offline draft/sync workflow, and feature work through separate reviewed PRs.
