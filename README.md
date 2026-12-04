# INTEX Team 308

PERN foundation for the Solomon Rise & Care Association project. The released INTEX brief is the product source of truth. The three application areas share one React build and one Express deployment.

## SRCA logos

| Full color | Monochrome variants |
| --- | --- |
| <img src="docs/brand/srca-logo-color.jpg" width="220" alt="Full-color Solomon Rise &amp; Care Association logo"> | <img src="docs/brand/srca-logo-monochrome.jpg" width="320" alt="Black-on-white and white-on-navy Solomon Rise &amp; Care Association logo variants"> |

## Live sites and reviewer access

The public website and staff workspace use separate URLs:

- **Public website:** [https://intex.3-08.is404.net/](https://intex.3-08.is404.net/) — open to everyone; no sign-in is required.
- **Staff/admin workspace:** [https://intex.3-08.is404.net/admin](https://intex.3-08.is404.net/admin) — invited staff sign in with their email and verification code. Reviewers without a staff invitation should use the temporary reviewer workspace below.
- **Android field app and installation instructions:** [https://intex.3-08.is404.net/field/](https://intex.3-08.is404.net/field/)

### Temporary reviewer login

> **TA and judge access:** Open [https://intex.3-08.is404.net/review](https://intex.3-08.is404.net/review), then sign in with username **`reviewer`** and password **`SRCA-Judges-2026!`**.

The reviewer workspace shows all six current staff sections: Overview, Field Reports, Website Content, CRM, University projects, and Staff accounts. Its records are fictional and isolated from production. Website Content can be edited for demonstration, but those changes stay in the reviewer's browser and cannot publish to the live website. This temporary login expires **December 5, 2026 at 11:59 p.m. MST** and must be removed before the system receives real data.

## Stack

Routine team PRs use [one CI check and GitHub auto-merge](docs/PR_WORKFLOW.md). Codex review is optional; actual course teammate-review evidence remains a separate requirement.

**Team and coding agents:** start with [AGENTS.md](AGENTS.md), [TEAM_START](docs/TEAM_START.md), and the [source index](docs/SOURCE_INDEX.md). Each teammate should run the startup verification in TEAM_START from their own account. [Lot's workflow](docs/LOT-WORKFLOW.txt) and [teammate dependency checklist](docs/LOT-DEPENDENCIES.txt) are dated planning references, not live Trello or completion evidence.

PostgreSQL, Express, React + Vite, Node.js 22. Production uses a separate Amazon RDS database and one Elastic Beanstalk Node.js environment in us-west-2. The PR check builds the app; a merge to `main` triggers GitHub Actions deployment using an AWS OIDC role restricted to this repository and branch.

## Local development

Jacob owns the [standalone Android field app](field-app-expo/README.md). It has its own Expo dependencies, lockfile, and EAS preview workflow. The website's `/field/` route is its download and installation page.

Install Node.js 22, run `npm ci` then `npm run dev`, and open http://localhost:5173. The public pages are `/`, `/about` (including Our Work), and `/contact`; old `/our-work` links land on the combined About page. Staff and field apps are at `/admin` and `/field`. Express runs on port 3000. `/api/health` checks the app; `/api/db-health` runs `SELECT 1` against PostgreSQL. Set `DATABASE_URL` locally from `.env.example` when database work begins; do not commit credentials. Run `npm test` and `npm run build` before a pull request. The production server uses `npm start` and serves `client/dist` on `PORT`.

See [docs/FOUNDATION.md](docs/FOUNDATION.md) for code ownership, API boundaries, data flow, and what each developer can build next.

The [R8 PostgreSQL handoff](db/bootstrap/README.md) includes the base schema, lookup data, disposable samples, and clean-install verification.

The public site includes an [impact map shell and proposed data contract](docs/PUBLIC_MAP_CONTRACT.md). It shows no project markers until the approved, consent-safe database projection is integrated and reviewed.

The [S7 notification handoff](docs/INQUIRY_NOTIFICATIONS.md) describes the transactional outbox, SES worker, and domain and delivery gates before production email is enabled.

The [S6 inquiry protection contract](docs/INQUIRY_PROTECTION_CONTRACT.md) defines the proposed contact email key, separate inquiry retry key, and remaining form/database/rate-limit integration checks.

The three app areas were created in PR #4 and are on `main`. Matthew can build public pages in `client/features/public/`, Bryce can build staff screens in `client/features/admin/`, and Jacob can build the Android app in `field-app-expo/`. Lot coordinates shared APIs and database integration. Run `npm run dev` to open the public, admin, and download routes locally; a PR that passes CI and merges deploys through GitHub Actions to the shared AWS environment. Team members do not need individual AWS credentials to deploy.

For structural changes, run `npm run docs:sync` and commit [the generated project map](docs/PROJECT_MAP.md). Update [DECISIONS.md](DECISIONS.md) and [STATUS.md](STATUS.md) when architecture or deployment changes. The pull request check enforces both. See [AGENTS.md](AGENTS.md) for the full team rule.

See [the team deployment guide](docs/DEPLOY.md) for the GitHub-to-AWS steps, live URLs, and where to check a failed run.

The [R12 VPC template](infra/vpc-foundation.json), [network verification guide](docs/IS404_VPC_TEMPLATE.md), and [migration record](docs/R12_DEPLOYMENT.md) track the parallel course-compliant environment and cutover checks.

The [S14 build/configure/buy comparison](docs/BUILD_CONFIGURE_BUY.md) records provisional CRM, site-management and email options and the client decisions needed before committing to providers.

The [M11 staff access contract](docs/STAFF_ACCESS_CONTRACT.md) describes the tested server-side role helper and the remaining login/MFA integration; staff and field APIs remain closed.

The [staff invitation guide](docs/STAFF_INVITATIONS.md) describes the admin-only invitation flow, its opt-in runtime flag and the AWS permission gate.

See the [optional AI service and approval draft](docs/AI_SERVICE_AND_APPROVAL_DRAFT.md) for the proposed human review, privacy, cost, and manual fallback gates.

See [the security boundary and threat model](docs/SECURITY_THREAT_MODEL.md) for the current controls, open M25 gates, and the proposed guard/audit handoff.

See [the operator runbook](docs/RUNBOOK.md) for setup, release verification, common failures, current admin limitations, and the M27 handoff check.

The temporary class site is live at [https://intex.3-08.is404.net](https://intex.3-08.is404.net) through CloudFront. Viewer HTTPS and HTTP redirect work; the Beanstalk origin remains HTTP-only and the required load-balancer/VPC migration remains open. See [the domain and IS 404 plan](docs/DOMAIN_AND_IS404_PLAN.md) for ownership limits and next steps.

For the current service inventory, billing evidence, and ownership gaps, see [M24 costs and ownership](docs/COSTS_AND_OWNERSHIP.md). The $15 AWS alert is not an SRCA budget.

## Operations

Production uses a private RDS instance and a managed master password secret. Elastic Beanstalk injects `DB_SECRET` and `DB_HOST` into a dedicated instance role; it can reach the database through a restricted security group. AWS account 272175291884 has a $15 monthly budget alert, which does not cap spending. The web and database resources incur charges while running.

Keep changes in feature branches and pass the required CI check before merging. The released rubric and deadline are authoritative. Staff sign-in, offline sync, and product tables are not yet implemented; their API areas currently fail closed.
