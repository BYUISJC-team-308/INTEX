# INTeX Team 308

Team 3-08 is building for Solomon Rise & Care Association. The released brief calls for a public website, a staff admin site, and an offline-first field application. The [Trello board](https://trello.com/b/WF83VR86/intex-3-08) is the live product backlog; the team adds time estimates there manually. The official course portal and brief govern submissions and deadlines.

## Team ownership

- Matthew Grigaratos (Shark Gumbo): public-facing site and brand.
- Bryce Harman: admin site and Scrum Master duties.
- Jacob Irish: mobile and offline field application.
- Lot Holmstead: backend, infrastructure, integration, remaining work, substantial admin work, and Product Owner duties.

All four contribute as developers. Card descriptions name a reviewer; assignment alone does not mean a feature is finished.

## Stack and shared workflow

JavaScript, React + Vite, Express, PostgreSQL 18 on Amazon RDS, and AWS Elastic Beanstalk in us-west-2. GitHub is the shared source of truth: work on a branch, open a pull request, get review, and merge to `main` when ready. GitHub Actions checks pull requests and deploys reviewed merges through an AWS OIDC role. The repository is currently public; never commit credentials, private records, `.env`, or course materials.

## Development

Install Node.js 22 and run `npm install` and `npm run dev` if working locally. The Vite client opens at http://localhost:5173 and Express runs on port 3000. `/api/health` checks the app; `/api/db-health` runs `SELECT 1` against PostgreSQL. Set `DATABASE_URL` locally from `.env.example` without committing credentials. Run `npm test` and `npm run build` before a pull request. Production uses `npm start` and serves `client/dist` on `PORT`.

## Operations

Production uses a private RDS instance and a managed database password secret. Elastic Beanstalk receives `DB_SECRET` and `DB_HOST` through its environment and dedicated instance role; a restricted security group controls database access. AWS account 272175291884 has a $15 monthly budget alert, not a spending cap. The web and database resources incur charges while running.

[PR #1](https://github.com/BYUISJC-team-308/INTEX/pull/1) merged the starter app and deployment workflow. Verify the current deployment, database connectivity, security settings, and final course rubric before relying on them for submission. The product goal and key results on Trello are proposals pending team confirmation; scope and schema decisions should follow the official brief and team review.
