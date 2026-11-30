# INTeX Team 308

A four-person BYU Information Systems preparation scaffold. The official assignment will define product requirements and database schema.

## Stack

JavaScript, React + Vite, Express, PostgreSQL 18 on separate Amazon RDS, and one AWS Elastic Beanstalk Node.js environment in us-west-2. The team repository is private. The PR check builds the app; a reviewed merge to `main` triggers GitHub Actions deployment using an AWS OIDC role restricted to this repository and branch.

## Local development

Install Node.js 22, run `npm install` then `npm run dev`, and open http://localhost:5173. Express runs on port 3000. `/api/health` checks the app; `/api/db-health` runs `SELECT 1` against PostgreSQL. Set `DATABASE_URL` locally from `.env.example`; do not commit credentials. Run `npm test` and `npm run build` before a pull request. The production server uses `npm start` and serves `client/dist` on `PORT`.

## Operations

Production uses a private RDS instance and a managed master password secret. Elastic Beanstalk injects `DB_SECRET` and `DB_HOST` into a dedicated instance role; it can reach the database through a restricted security group. AWS account 272175291884 has a $15 monthly budget alert, which does not cap spending. The web and database resources incur charges while running.

Before declaring the pipeline ready, configure branch protection with one approval and required `check`, obtain a teammate review and merge of PR #1, then verify the GitHub deployment job and live app/database health endpoints. The released rubric and deadline are authoritative. Product tables, APIs, and UI are intentionally undecided.
