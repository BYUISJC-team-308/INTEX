# INTeX Team 308 — preparation readout

Updated November 19, 2026. This is a preparation demo; the official assignment will determine the product and submission requirements.

## What we can demonstrate now

- **Team repository:** https://github.com/BYUISJC-team-308/INTEX (private).
- **Starter PR:** https://github.com/BYUISJC-team-308/INTEX/pull/1 — JavaScript, React/Vite, Express, GitHub Actions, shared agent instructions. The latest PR check passed.
- **Live placeholder over HTTPS:** https://di74k52b2hkpj.cloudfront.net. A request to `/api/health` returned HTTP 200 with `{"status":"ok","stage":"placeholder"}` on November 19.
- **Real database check:** `https://di74k52b2hkpj.cloudfront.net/api/db-health` returned HTTP 200 with `{"status":"ok"}` after executing `SELECT 1` against our private RDS PostgreSQL 18 instance. TLS certificate validation uses the AWS us-west-2 RDS CA bundle.
- **AWS setup:** separate Elastic Beanstalk Node.js environment, private RDS instance, restricted security groups, managed DB secret, and GitHub OIDC role limited to this repo's `main` branch.
- **FigJam delivery flow:** https://www.figma.com/board/KMNiJk5HQJg9BIq3J54MMJ.
- **Readiness tracker:** https://github.com/BYUISJC-team-308/INTEX/issues/2.

CloudFront provides HTTPS for visitors. Its connection to the current Elastic Beanstalk origin is HTTP; use this for the temporary class demo. Before processing sensitive user data, add HTTPS at the origin or choose a fully encrypted hosting path.

## Remaining rehearsal

1. In GitHub repository settings, protect `main`: require a pull request, one teammate approval, and the `check` job; enforce the rule for admins. The connected OAuth app is restricted by the organization, so this setting needs an authenticated organization admin in GitHub.
2. Have a teammate review PR #1, then merge. Confirm the `push main` deployment job succeeds and that the React/Express app replaces the placeholder on the HTTPS URL. Recheck both health endpoints.
3. Confirm all four people have repository access. Assign accountable owners for Scrum/AWS, product/design, database/backend, frontend/QA, and have each person rehearse a branch, PR, review, and merge.
4. Investigate Elastic Beanstalk enhanced health: the live instance reports Ok and both endpoints pass, but the environment dashboard still lists a retired instance with No Data and a service-role assumption warning.
5. Monitor costs. The AWS budget is a $15/month alert, not a spending cap; the running EC2, RDS, and CloudFront resources can incur charges.

At kickoff, read the official rubric and deadline, then decide the MVP, ERD, SQL migrations, UI, and evidence. Keep those decisions out of the preparation scaffold until the prompt arrives.
