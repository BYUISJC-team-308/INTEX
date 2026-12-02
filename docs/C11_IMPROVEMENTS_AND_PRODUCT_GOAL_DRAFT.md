# C11 improvement list and proposed product goal

Prepared December 2, 2026. These are **candidates for team/client review**, not approved scope or measured outcomes. The live [C11 card](https://trello.com/c/dDDQmr5S) and FigJam Product Goal section must be checked before changing backlog priority. Keep the C5 donor-newsletter proposal on hold while its FigJam Won't Have conflict remains unresolved.

## Improvement candidates

| Candidate | Observed or reported pain | Smallest validation |
| --- | --- | --- |
| Offline report recovery and duplicate visibility | The client reportedly moves paper records to Excel; Android sync and backend integration are not yet verified end to end | Have a field tester save offline, restart, sync, and confirm exactly one DB row/audit event by report ID |
| Photo upload with consent withdrawal | The Expo app records photo count but does not upload files; public photos require consent | Test private upload, review, approved publication, then withdrawal and public removal |
| CRM follow-up reminders | Inquiry/CRM workflow exists, but real outbound email is gated on an SRCA-owned sender domain | Interview staff on missed follow-ups; test an in-app overdue queue before email |
| Excel-to-PostgreSQL import preview | Current field workflow reportedly re-enters data in Excel | Use synthetic rows to evaluate validation, duplicate detection, and human approval before any import |
| Low-bandwidth field mode | In-country mobile use needs resilient, lightweight screens | Test first load and saved-report flow on throttled 3G and a low-end Android device |

These are hypotheses from the [channel summary](SLACK_PARAMETERS.md) and current repo status, not client requests or evidence that an improvement is complete. Capture tester role, date, task, observed failure, and severity before selecting C11 work.

## Proposed Product Goal for discussion

> Give SRCA staff one trustworthy path from an offline field visit or supporter inquiry to a reviewed PostgreSQL record, while showing the public only approved, consent-safe results.

Possible acceptance measures for a later team decision: one offline Android report survives restart and syncs once; staff can locate and review that record; one consent-safe approved result appears on the public site; unauthenticated or unapproved records remain private. Set dates and quantitative targets only after the team reviews the live FigJam goal and client/instructor requirements. This paragraph is a proposal, not the agreed Product Goal.
