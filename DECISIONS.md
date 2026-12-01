# Decisions

- Team repository: `BYUISJC-team-308/INTEX`.
- Team areas: Matthew owns public-facing work, Bryce owns admin, Jacob owns the mobile field app, and Lot owns shared backend and integration. Trello card ownership remains the specific task assignment.
- JavaScript, React + Vite, Express, PostgreSQL on separate Amazon RDS, one Elastic Beanstalk Node.js environment in us-west-2.
- GitHub Actions checks pull requests; reviewed merges into `main` deploy to AWS through OIDC.
- The released INTEX brief defines three connected product areas. Keep them under one React and Express deployment: `/`, `/admin`, and `/field`.
- Keep the public overview empty until metrics can be calculated from approved field entries. Do not put demonstration numbers on the public site as real impact.
- Staff and field API routes return a closed response until authenticated staff sessions, MFA, roles, and audit logging are implemented. Do not add a fake login or unprotected write endpoint.
- The normalized PostgreSQL schema and migrations will follow the IS 402 workbook and ERD; this foundation does not preempt that design.
