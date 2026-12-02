# C4/C6 inquiry proposal contract (preparation)

Prepared December 2, 2026 for Lot and Bryce to review. C4 and C6 are in the Sprint Backlog and assigned to Lot in the latest board snapshot available to this session. The detailed acceptance notes below come from the dated [Lot workflow](LOT-WORKFLOW.txt); the live card descriptions were not re-opened here.

`server/lib/ai-inquiry-proposals.js` has two pure constructors. They require S13's separate AI-use consent and fixed input allowlist, then validate an **injected** model response. They have no provider, route, database write, send, publish, or automatic assignment. The tests inject synthetic responses. Nothing in this branch demonstrates AI quality or live CRM integration.

| Contract | Private output | Still missing for the card |
| --- | --- | --- |
| `prepareTriageProposal(record, response)` | Bounded type, pillar, value hint, spam flag, and owner queue; extra model fields are discarded. | Actual provider output, staff override UI and durable override/audit log, evaluation on C9's cases. |
| `prepareReplyDraft(record, response, { id, revision })` | Unsent `inquiry_reply` draft with `pending_review` status, compatible with C7's approval shape. Recipient and send flags are discarded. | Staff editable/persisted draft, real consent lookup, PII review, exact approval persistence, and an authenticated send path with a bypass test. |

The S13 payload contains only the inquiry's existing type and category labels. It contains no free-text message, so a provider cannot infer content-based type, value, spam, or a personalized reply from it. Do not claim C4 or C6 complete from these constructors. A separate, reviewed safe-summary contract and persisted AI-use consent are needed before any live provider call. Until then, staff use the manual CRM queue and reply editor. The C5 newsletter idea remains on hold because of its FigJam scope conflict.

Any later integration must load consent and inquiry from trusted server storage, send only the approved sanitized projection, treat the returned suggestion as untrusted, keep the proposed draft private, and let verified staff override it. Before sending a reply, the route must enforce M11 session/MFA and CSRF, load the current draft plus persisted approval, run C7's `authorizeAiRelease`, and log the human action. Approval must be tied to the exact revision and text. An outage must leave the manual workflow usable, as specified in the [C7/C8 operating draft](AI_SERVICE_AND_APPROVAL_DRAFT.md).
