# Team deployment

Everyone works through GitHub. A reviewed merge to `main` triggers one GitHub Actions workflow that builds the PERN app and deploys it to the shared Elastic Beanstalk environment. The workflow assumes a short-lived AWS role through GitHub OIDC, restricted to this repository's `main` branch. The environment uses its `intex-eb-service-role` operations role for downstream deployment steps. Team members do not need personal AWS deploy keys.

1. Clone `BYUISJC-team-308/INTEX` and create a feature branch from current `main`.
2. Work in the relevant [application area](PROJECT_MAP.md). Run `npm ci`, `npm test`, and `npm run build`. For an architecture or deployment change, update [DECISIONS.md](../DECISIONS.md) and [STATUS.md](../STATUS.md); run `npm run docs:sync` and commit the generated map.
3. Push the branch and open a PR. Wait for the `check` job, have another teammate review, then merge to `main`.
4. Open [GitHub Actions for this repository](https://github.com/BYUISJC-team-308/INTEX/actions/workflows/deploy.yml). The `deploy` job uploads the built app, updates Elastic Beanstalk, waits for the environment, verifies the commit, and probes `/api/health`. A green run is the release signal.
5. If a deployment fails, open the failed job log and the Elastic Beanstalk environment events. The workflow can retry the same commit without recreating its application version. Do not assume a green build means a successful deployment.

The [public site](https://intex.3-08.is404.net/), [admin shell](https://intex.3-08.is404.net/admin), and [field shell](https://intex.3-08.is404.net/field) are live at the temporary class hostname. CloudFront redirects HTTP to HTTPS and presents an exact-hostname ACM certificate. The staff and field APIs intentionally reject data access until real sign-in, MFA, and roles are built. GitHub Actions still deploys to the underlying `intex-production` Beanstalk environment and probes its `/api/health` endpoint; the CloudFront URL is the visitor-facing address. CloudFront's origin connection is currently HTTP. The course-compliant VPC, two-AZ ALB, origin HTTPS, and final handoff evidence remain open; see [the domain and IS 404 plan](DOMAIN_AND_IS404_PLAN.md).

The first verified fresh-version release through the shared workflow was [the PR #6 main-branch run](https://github.com/BYUISJC-team-308/INTEX/actions/runs/46557501141). Check the current Actions run and environment health for the latest state.
