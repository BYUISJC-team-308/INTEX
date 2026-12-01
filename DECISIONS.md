# Decisions

- The team repository is `BYUISJC-team-308/INTEX`. Its current GitHub visibility is public; keep credentials, private records, and course materials out of it.
- Team ownership agreed November 30, 2026: Matthew Grigaratos (Shark Gumbo) leads public-facing work; Bryce Harman leads the admin site; Jacob Irish leads mobile and offline field work; Lot Holmstead covers backend, infrastructure, integration, and other gaps, and contributes substantially to admin work. Lot is Product Owner; Bryce is Scrum Master. All four remain developers.
- JavaScript, React + Vite, Express, PostgreSQL on separate Amazon RDS, and one Elastic Beanstalk Node.js environment in us-west-2 remain the starter architecture. Product schema and final feature scope require team review against the released assignment.
- GitHub Actions checks pull requests; reviewed merges into `main` deploy to AWS through OIDC. PR #1 was merged into `main`.
- The live [Trello product backlog](https://trello.com/b/WF83VR86/intex-3-08) has named owners and reviewers for client features and course deliverables. The team will enter time estimates manually. The product goal and key results on the board are proposals pending team confirmation.
- Course requirements take priority over optional client wishlist features. Do not claim a feature or submission is complete without review and supporting evidence.
