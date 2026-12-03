# C11 Additional Useful Features & Product Goal Review

Updated December 3, 2026 (`Owner / Product Owner: Lot Holmstead`) to close out [C11](https://trello.com/c/dDDQmr5S) with explicit **problem, proposed feature, expected benefit, effort/maintenance evaluation, and PO scope decisions** before any implementation.

## Evaluated Feature Candidates & PO Scope Decisions

| Problem (Staff / Donor Pain) | Proposed Feature | Expected Benefit | Work / Time / Maintenance Evaluation | PO Scope Decision (Dec 3, 2026) |
| --- | --- | --- | --- | --- |
| Supporters wait days without confirmation and staff miss new inquiries | **Automated SES inquiry acknowledgments & assigned-staff alerts (`S7` / `C10`)** | Immediate supporter acknowledgment and clear staff ownership without exposing private inquiry text | Low ongoing maintenance; already built, migrated (`023`/`027`), and verified live on `intex-r12-production` using temporary sender `intex.lotholmstead.com` | **Committed & Shipped** (`C10` & `S7` `Done`; migrate sender domain when SRCA acquires one) |
| Small staff spend manual time sorting inquiries and drafting initial replies | **Privacy-safe AI triage, reply drafts & donor updates (`S13`, `C4`–`C8`)** | Faster inquiry routing and first-reply drafting with strict PII allowlist and mandatory human approval | Low cost (~$0.08/mo at 1k requests on Bedrock `mistral.ministral-3-8b-instruct`); graceful `503` manual fallback | **Committed & Shipped** (`S13`, `C4`–`C9` `Done`) |
| Field teams in Solomon Islands work in intermittent connectivity and risk duplicate paper-to-Excel re-entry | **Offline Android sync & admin review inbox (`M18`–`M20`, `M22`)** | Single trustworthy PostgreSQL record per visit with idempotent retry deduplication | Core sync + admin review already shipped; full offline conflict UI (`S11`) and 10-report field soak (`M23`) remain in team backlog | **Core Shipped; `S11`/`M23` stay in Sprint Backlog** |
| Field staff want direct binary photo upload with per-person consent withdrawal from mobile (`M21`) | **Resumable S3 photo upload + consent-withdrawal scrubbing** | Eliminates manual desktop photo attachment after field visits | High mobile + S3 presigned-upload + moderation maintenance before Thursday handoff | **Deferred (Post-Handoff Backlog)** — not committed for current sprint |
| Historical field data currently lives in Excel spreadsheets | **Excel-to-PostgreSQL import preview** | Faster migration of legacy paper/Excel records | Medium risk of bad/unconsented data import; manual entry covers current pilot volume | **Deferred (Post-Handoff Backlog)** — evaluate only if SRCA requests bulk historical import |
| Rural Solomon Islands users browse on slow 3G / low-end Android devices (`S10`) | **Low-bandwidth field mode & Lighthouse 3G budget pass** | Faster page load and lower mobile data cost | Already mitigated partially via progressive hero video (`shouldLoadHeroVideo` skips on `Save-Data`/slow connections); full 3G audit deferred | **Deferred (Optional Polish)** |

## Summary of Scope Discipline
- **No unspecified feature is automatically committed.** Every candidate outside the already-shipped `C10`/`S7` and `S13`/`C4`–`C9` work is explicitly **Deferred** to post-handoff backlog so the team protects stability, security, and handoff readiness.

## Proposed Product Goal (for Team Review — [Card IllB4J8o](https://trello.com/c/IllB4J8o))

> Give SRCA staff one trustworthy path from an offline field visit or supporter inquiry to a reviewed PostgreSQL record, while showing the public only approved, consent-safe results.
