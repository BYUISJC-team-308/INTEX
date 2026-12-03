# C4/C6 inquiry proposal helper contract (historical preparation)

Prepared December 2, 2026 for Lot and Bryce to review. This describes the pure helper modules before [PR #107](https://github.com/BYUISJC-team-308/INTEX/pull/107) added live opt-in routes, consent storage, staff review controls, and a Bedrock provider. See [the current AI operating document](AI_SERVICE_AND_APPROVAL_DRAFT.md) for the live path.

`server/lib/ai-inquiry-proposals.js` has two pure constructors. They require S13's separate AI-use consent and fixed input allowlist, then validate an **injected** model response. The helpers themselves have no provider, route, database write, send, publish, or automatic assignment. The current CRM integration lives in `server/routes/ai.js` and `server/lib/ai-store.js`. The separate C9 synthetic benchmark does not exercise those live routes.

| Contract | Private output | Gap at the time this helper was prepared |
| --- | --- | --- |
| `prepareTriageProposal(record, response)` | Bounded type, pillar, value hint, spam flag, and owner queue; extra model fields are discarded. | Actual provider output, staff override UI and durable override/audit log, evaluation on C9's cases. |
| `prepareReplyDraft(record, response, { id, revision })` | Unsent `inquiry_reply` draft with `pending_review` status, compatible with C7's approval shape. Recipient and send flags are discarded. | Staff editable/persisted draft, real consent lookup, PII review, exact approval persistence, and an authenticated send path with a bypass test. |

The S13 payload contains only the inquiry's existing type and category labels. It contains no free-text message, so the live provider cannot infer content-based type, value, spam, or a personalized reply from inquiry text. Separate AI-use consent is now persisted for opt-in inquiries. Sending real inquiry text would still require a separately reviewed safe-summary contract. Staff retain the manual CRM queue and reply editor.

The live integration loads consent and inquiry from server storage, sends the sanitized projection, treats the result as an untrusted suggestion, and keeps drafts under staff review. Before sending a reply, it enforces M11 session/MFA and CSRF, loads the current draft plus persisted approval, runs C7's `authorizeAiRelease`, and logs the human action. Approval is tied to the exact revision and text. Its outage path preserves the manual workflow, as specified in the [C7/C8 operating document](AI_SERVICE_AND_APPROVAL_DRAFT.md).
