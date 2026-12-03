# C7/C8 AI approval and operating documentation

Updated December 2, 2026 to reflect the live production configuration on `intex-r12-production` (`us-west-2`) and merged implementation in [PR #107](https://github.com/BYUISJC-team-308/INTEX/pull/107) and [PR #108](https://github.com/BYUISJC-team-308/INTEX/pull/108).

A separate C9 synthetic-only comparison used Nova Lite through existing student credentials on December 2. It did not read live inquiries, change the production model or IAM policy, or alter this operating plan. Its [report](https://docs.google.com/document/d/1Aftt45jn_z6Vkbd-KRYBIBO-HzFaWLn4/edit?usp=drivesdk&ouid=104669076618536681020&rtpof=true&sd=true) is exploratory evidence, not a production-quality claim.

## Live service, scope, and IAM boundary

- **Provider & Model:** Amazon Bedrock Runtime (`@aws-sdk/client-bedrock-runtime`, `ConverseCommand`) in `us-west-2` using `mistral.ministral-3-8b-instruct` (`AI_BEDROCK_MODEL_ID=mistral.ministral-3-8b-instruct`, `INTEX_ENABLE_AI_ASSISTANCE=true`).
- **IAM Permission:** `intex-eb-instance-role` has inline policy `intex-bedrock-invoke` granting `bedrock:InvokeModel` solely on `arn:aws:bedrock:us-west-2::foundation-model/mistral.ministral-3-8b-instruct`. No browser-side API keys exist.
- **Data Sent (S13 Boundary):**
  - Inquiry triage (`C4`) and reply drafting (`C6`) use `sanitizeInquiryForAi` (`server/lib/ai-inquiry-input.js`), sending only `{ schema, inquiryType, pillars, supportTypes }`. Requires both `contact_consent = true` and separate opt-in `ai_use_consent = true` (`db/migrations/028_ai_assistance.sql`). Personal names, emails, phone numbers, free-text inquiry messages, locations, and photos are never sent.
  - Donor update drafting (`C5`, admin-only) uses `sanitizeNewsletterSources` (`server/lib/ai-provider.js`), sending only approved, non-withdrawn summaries with redacted contact strings and internal source IDs.

## Cost model and monthly assumptions

AWS Bedrock on-demand text inference is billed per 1M input and output tokens. Using AWS Bedrock Oregon (`us-west-2`) reference pricing for `Mistral 8B` (`$0.15` / 1M input tokens, `$0.15` / 1M output tokens — [AWS Bedrock pricing](https://aws.amazon.com/bedrock/pricing/)):

| Assumption | Estimate |
| --- | ---: |
| Suggestions per month (triage + drafts) | 1,000 |
| Avg input / output tokens per suggestion | 350 / 200 |
| Monthly input / output tokens | 350,000 / 200,000 |
| Estimated monthly model inference | $0.0525 + $0.030 = **$0.08/month** |

*(Even at a conservative 1,000 input / 500 output tokens per request, 1,000 requests/month is **$0.225/month**.)*

## Human approval contract (C7)

`server/lib/ai-approval.js` and `server/lib/ai-store.js` persist every AI draft in `ai_draft` (`status = 'pending_review'`) and bind human approval in `ai_approval` to `(draft_id, revision, content_hash)`:
- Editors/admins may approve `inquiry_reply` drafts; only `admin` may draft, approve, or publish `public_content` drafts.
- Any edit to a draft (`PATCH /api/admin/ai/drafts/:draftId`) increments `revision`, resets `status = 'pending_review'`, and revokes prior approvals.
- Outbound SES sends (`/send`) and newsletter publication (`/publish`) call `authorizeAiRelease` inside a PostgreSQL transaction against trusted rows. Automated bypass tests in `server/routes/ai.test.js` verify `409 approval_required` and `403 forbidden` enforcement.

## Outage and manual fallback (C8)

`createBedrockAiProvider` enforces an `8000ms` timeout (`AbortSignal.timeout`) and classifies timeouts, `429` throttling, `503` unavailability, and malformed JSON into `AiProviderError` (`ai_timeout`, `ai_rate_limited`, `ai_unavailable`, `ai_invalid_response`):
- `/api/admin/ai/*` returns **`503 { error, manualFallback: true }`** without mutating `inquiry`, `supporter`, or `ai_draft` rows.
- `CrmAiPanel.jsx` and `AiNewsletterPanel.jsx` display *"AI suggestion unavailable. Continue with the manual CRM workflow."* while keeping all manual CRM assignment, note, and `Log response` controls usable.
- Verified in `server/lib/ai-provider.test.js` (timeout & 429 classification) and `server/routes/ai.test.js` (`C8 outage returns 503 manualFallback without mutating drafts or sending emails`).
