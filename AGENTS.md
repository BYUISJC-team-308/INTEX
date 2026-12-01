# INTeX team instructions

Read README.md, STATUS.md, and docs/FOUNDATION.md before editing. Use JavaScript and the PERN stack. Keep the frontend in `client/` and backend in `server/`. Use reviewed pull requests, small changes, and clear ownership. Never commit credentials, `.env`, or course materials. Treat the released assignment rubric as authoritative.

The public site is at `/` and `client/features/public/`; the admin site is at `/admin` and `client/features/admin/`; the field app is at `/field` and `client/features/field/`. API modules live in `server/routes/`. Use docs/PROJECT_MAP.md for the current generated file map.

Whenever a change affects architecture, app routes, API contracts, authentication, database structure, deployment, team ownership, or delivery status, update README.md or docs/FOUNDATION.md as appropriate, record the decision in DECISIONS.md, and update STATUS.md in the same PR. Run `npm run docs:sync` to regenerate the structural map. The PR check rejects stale maps and architecture changes that omit DECISIONS.md or STATUS.md. Review the generated map and written notes; a script cannot infer the reason for a decision.
