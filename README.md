# INTeX Team 308

Preparation scaffold for the four-person BYU Information Systems INTeX. Product requirements and database schema will follow the official assignment.

## Stack and workflow

JavaScript, React + Vite, Express, Amazon RDS PostgreSQL, AWS Elastic Beanstalk (us-west-2). Open a feature branch and pull request; checks run on the PR. After one teammate reviews and merges to `main`, the workflow deploys to AWS once the required AWS resources and GitHub variables are configured.

## Run locally

Install Node.js 22. Run `npm install` then `npm run dev`. Open http://localhost:5173; `/api/health` proxies to Express on port 3000. Run `npm test` and `npm run build` before a PR. The production server uses `npm start` and serves `client/dist` on `PORT`. Add local PostgreSQL credentials to `.env` using `.env.example` as a template; the app does not access the database until the released problem defines tables and queries.

## AWS prerequisites

Set a budget alert, create a separate RDS PostgreSQL instance and a single-instance Elastic Beanstalk Node.js environment, and permit DB ingress only from the application security group. Store the DB connection string in the application environment securely, configure a GitHub OIDC role restricted to this repository's `main` branch with the needed S3 and Elastic Beanstalk permissions, and create an application-version S3 bucket. Set GitHub Actions variables `AWS_ROLE_ARN`, `EB_BUCKET`, `EB_APPLICATION_NAME`, and `EB_ENVIRONMENT_NAME`. Protect `main` with one required review and the `check` job; rehearse a reviewed merge. Confirm the official rubric and deadline before committing feature scope.
