# Decisions

## Interim class HTTPS route — November 30, 2026

- Use the instructor's `intex.3-08.is404.net` namespace for the course demo, subject to confirming instructor permission for INTEX use. Keep SRCA-owned domain and sender identity as separate handoff decisions.
- Reuse existing CloudFront distribution `E36N4NED0GV3EY` as the public HTTPS front door. Attach an exact-hostname ACM certificate in `us-east-1`, keep viewer HTTP-to-HTTPS redirection, and point the class CNAME to the distribution. This provides a working public address without changing the GitHub-to-Beanstalk deployment target.
- CloudFront currently contacts the Beanstalk origin over HTTP. The `us-west-2` ACM certificate is reserved for a future ALB. Migrate the app and database to a non-overlapping VPC with a two-AZ load-balanced Beanstalk environment, then configure origin HTTPS and the course handoff evidence. Do not count the CloudFront cutover as R12 completion.

## Shared agent guidance — November 30, 2026

- Repository AGENTS.md is the team's durable agent entry point, with docs/TEAM_START.md for startup/access verification and docs/SOURCE_INDEX.md for authoritative source routing. External permissions remain specific to each teammate/session.
- Keep original requirements/course materials in their authorized locations. Link sources rather than duplicating restricted material into GitHub. Live Trello controls assignments; task-specific ownership can differ from area ownership or stale description text.
- Lot's workflow/dependency references are dated planning snapshots. Refresh their assignment/status assumptions before implementation; do not treat proposed order or optional AI features as a scope commitment.

## Existing architecture decisions

- Team repository: `BYUISJC-team-308/INTEX`.
- Team areas: Matthew owns public-facing work, Bryce owns admin, Jacob owns the mobile field app, and Lot owns shared backend and integration. Trello card ownership remains the specific task assignment.
- JavaScript, React + Vite, Express, PostgreSQL on separate Amazon RDS, one Elastic Beanstalk Node.js environment in us-west-2.
- GitHub Actions checks pull requests; reviewed merges into `main` deploy to AWS through OIDC.
- The released INTEX brief defines three connected product areas. Keep them under one React and Express deployment: `/`, `/admin`, and `/field`.
- Keep the public overview empty until metrics can be calculated from approved field entries. Do not put demonstration numbers on the public site as real impact.
- Staff and field API routes return a closed response until authenticated staff sessions, MFA, roles, and audit logging are implemented. Do not add a fake login or unprotected write endpoint.
- The normalized PostgreSQL schema and migrations will follow the IS 402 workbook and ERD; this foundation does not preempt that design.
- PR #4 merged the three application areas into main. Everyone deploys through a reviewed PR into main and the shared GitHub Actions OIDC role; individual AWS credentials are not required for routine app deployment.
- A generated project map tracks feature folders, API modules, team commands, and deployment workflows. CI rejects a stale map and requires DECISIONS.md and STATUS.md in a PR that changes architecture or deployment files. Written decisions still require human review.
- The deployment workflow checks whether an application version already exists before creating it, so a retry of the same commit can continue to the environment update. It waits for the environment update, confirms the deployed commit, and probes app health before reporting success.
- The GitHub deployment role's trust remains restricted to this repository's `main` branch. Its permissions cover the INTeX application, environment, Elastic Beanstalk bucket and environment object prefix, CloudFormation stack reads, and Auto Scaling group reads needed by Beanstalk. No personal AWS credentials are needed for routine feature deployment.
- The production Elastic Beanstalk environment uses `intex-eb-service-role` as its operations role. Elastic Beanstalk uses that role for downstream deployment steps; the GitHub OIDC role starts releases only from this repository's `main` branch.
