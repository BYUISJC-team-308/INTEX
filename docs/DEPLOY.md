# Team deployment

Everyone works through GitHub. A reviewed merge to `main` triggers one GitHub Actions workflow that builds the PERN app and deploys it to the shared Elastic Beanstalk environment. The workflow assumes a short-lived AWS role through GitHub OIDC, restricted to this repository's `main` branch. The environment uses its `intex-eb-service-role` operations role for downstream deployment steps. Team members do not need personal AWS deploy keys.

1. Clone `BYUISJC-team-308/INTEX` and create a feature branch from current `main`.
2. Work in the relevant [application area](PROJECT_MAP.md). Run `npm ci`, `npm test`, and `npm run build`. For an architecture or deployment change, update [DECISIONS.md](../DECISIONS.md) and [STATUS.md](../STATUS.md); run `npm run docs:sync` and commit the generated map.
3. Push the branch and open a PR. Wait for the `check` job, have another teammate review, then merge to `main`.
4. Open [GitHub Actions for this repository](https://github.com/BYUISJC-team-308/INTEX/actions/workflows/deploy.yml). The `deploy` job uploads the built app, updates Elastic Beanstalk, waits for the environment, verifies the commit, and probes `/api/health`. A green run is the release signal.
5. If a deployment fails, open the failed job log and the Elastic Beanstalk environment events. The workflow can retry the same commit without recreating its application version. Do not assume a green build means a successful deployment.

The [public site](http://intex-production.eba-99vcpkug.us-west-2.elasticbeanstalk.com/), [admin shell](http://intex-production.eba-99vcpkug.us-west-2.elasticbeanstalk.com/admin), and [field shell](http://intex-production.eba-99vcpkug.us-west-2.elasticbeanstalk.com/field) are live. The staff and field APIs intentionally reject data access until real sign-in, MFA, and roles are built. Custom DNS and HTTPS are separate course requirements still to complete; the Elastic Beanstalk URL is only the current test address.

The first verified fresh-version release through the shared workflow was [the PR #6 main-branch run](https://github.com/BYUISJC-team-308/INTEX/actions/runs/46557501141). Check the current Actions run and environment health for the latest state.
