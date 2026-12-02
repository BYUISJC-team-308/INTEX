# C7/C8 AI approval and operating plan (draft)

Prepared December 2, 2026 for Lot and Bryce's review. C7 and C8 are Could Have cards in the live Sprint Backlog, assigned to Lot with Bryce reviewing. These safeguards are required **if** the team selects AI assistance. This document is a proposal and no provider, IAM permission, production flag, or billable inference has been enabled.

## Proposed narrow scope and service

A later AI feature could suggest inquiry categories (C4) or editable reply text (C6) inside the authenticated CRM, after its input contract is approved. **Do not** send messages or publish public content from a model callback. C5 newsletters remain on hold because the board and FigJam scope conflict. A proposed service is Amazon Bedrock on-demand in `us-west-2`, so the backend could use its existing AWS environment without putting a provider key in the browser. Final model selection requires C9's 30-sample evaluation, client approval of AI use, an AWS price readback, and authorized AWS access with documented IAM/cost impact.

The merged S13 sanitizer's current outbound contract is only `schema`, `inquiryType`, `pillars`, and `supportTypes`, each drawn from strict labels. It requires contact consent and separate, current AI-use consent. No message text, names, email addresses, beneficiary data, location, photos, tokens, or database credentials may go to a model. Treat model output as an untrusted suggestion. The server must verify consent again at invocation and store only the minimum needed for a draft; withdrawal stops new calls. This is design intent, not evidence that live inquiries currently have an AI-consent field or that any provider request has been sent. The current labels alone cannot support content-based triage or personalized replies; those uses need a separately reviewed safe-summary contract before C4/C6 can use real inquiry text.

Before using Bedrock, verify model availability and the account's data-retention setting in the chosen Region. AWS documents that retention can be set per Region and may inherit a model default; do not assume zero retention without checking the account setting ([AWS data retention](https://docs.aws.amazon.com/bedrock/latest/userguide/data-retention.html)).

## Cost model, not a budget approval

AWS lists on-demand text inference by input and output tokens. For a **price illustration**, its Bedrock pricing page lists Mistral 8B 3.0 in US West (Oregon) at **$0.15 per 1 million input tokens and $0.15 per 1 million output tokens** ([AWS Bedrock pricing](https://aws.amazon.com/bedrock/pricing/), checked December 2, 2026). This is a comparator, **not** a chosen or tested model.

| Assumption | Illustration |
| --- | ---: |
| Suggestions per month | 1,000 |
| Input / output tokens per suggestion | 1,000 / 500 |
| Monthly input / output tokens | 1,000,000 / 500,000 |
| Estimated model inference | $0.15 + $0.075 = **$0.225/month** |

Actual cost = `(input tokens / 1,000,000 × current input rate) + (output tokens / 1,000,000 × current output rate)`, summed for all calls, retries, models, and Regions. Real prompts, output lengths, evaluation runs, logs, storage, and any network charges could change the bill. Before activation, record the selected model's current Oregon rates, a measured token sample, a monthly request ceiling, a spend alert, and the SRCA-approved operating budget. The existing AWS alert is not an SRCA budget.

## Human approval contract (C7)

`server/lib/ai-approval.js` prepares a version- and content-bound approval from a verified staff session. It allows editors/admins to approve inquiry replies and admins to approve public content. `authorizeAiRelease` rejects missing, revoked, stale, edited, or mismatched approval. It does **not** send or publish. A future CRM route must load the draft and approval from trusted PostgreSQL rows, require current MFA/session and CSRF, persist the human approval and audit event atomically, then call the gate immediately before an external send or publish. Never accept an approval object from the browser. Re-editing a draft requires new approval. The actual outbound path must be tested for bypasses before C7 can be marked Done.

## Outage and manual fallback (C8)

If the provider is disabled, times out, returns 429/503, or fails privacy validation, show “AI suggestion unavailable” and keep the existing manual CRM queue and reply editor usable. Do not change inquiry assignment, lose a staff draft, send a partial AI reply, or publish any model text. A staff member can classify the inquiry and compose a reply manually. Do not automatically retry a send or publish when service returns; any AI suggestion remains a draft requiring fresh human review. AWS distinguishes 429 quota throttling from 503 temporary capacity and recommends bounded retries with backoff for eligible inference requests ([AWS error guidance](https://docs.aws.amazon.com/bedrock/latest/userguide/troubleshooting-api-error-codes.html)); the team should keep those retries outside the manual workflow.

**Required acceptance simulation:** with a fake provider that throws and another that times out, open a synthetic inquiry in the CRM, preserve a manually edited reply through reload, confirm no external send/publication occurred, and record the request ID, reviewer, status, and screenshots. This has **not** been run against a wired provider or CRM UI yet; C8 remains open. Bryce should review the manual fallback and C7 release gate before C4/C6 integration.
