# Status

The starter app and GitHub Actions check are in PR #1. Latest observed PR check: passing. AWS resources for INTeX have been created in us-west-2: a separate single-instance Elastic Beanstalk environment, private PostgreSQL 18 RDS instance, dedicated security groups and instance role, managed database secret, and a GitHub OIDC deployment role restricted to this repository's main branch. The existing monthly AWS budget is $15; this is an alert, not a spending cap.

To complete the rehearsal: enable main branch protection (one approval and passing `check` job); have another teammate review and merge PR #1; verify the deployment run and live `/api/health` and `/api/db-health`; adjust permissions or TLS trust if the first run identifies a concrete issue. Confirm four-member access, official rubric, deadline, Trello/Figma workspaces, and course knowledge sharing.
