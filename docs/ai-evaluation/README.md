# C9 inquiry evaluation preparation

Prepared December 2, 2026 for Lot's **Product Backlog** C9 card. The live card requires at least 30 realistic, privacy-safe inquiries, reviewer-defined labels, predictions, a scoring method, accuracy results, and limitations. Bryce's label review remains outstanding. The dated [Lot workflow](../LOT-WORKFLOW.txt) also calls for evaluating C4 triage and C6 reply drafts. These files prepare that evidence; they do **not** report model performance or complete C9.

## Dataset and proposed labels

[`cases.json`](cases.json) contains 30 hand-written synthetic inquiries. They contain no real customer names, email addresses, phone numbers, beneficiary details, photos, or links. `synthetic: true` marks every case. The examples include donor, funder, university, business, volunteer/mentor, other, and two spam cases. Some messages mention fictional dollar amounts solely to test whether a suggestion notices an explicit amount; the site does not take donations.

`expected` uses the CRM's six inquiry types and the three R8 pillars. The other labels are **evaluation proposals**, not a production CRM contract:

| Field | Meaning |
| --- | --- |
| `pillars` | Set of relevant pillars; `[]` means no supported pillar. Order does not matter. |
| `valueHint` | `amount-stated`, `in-kind`, `interest`, `not-applicable`, or `unknown`. It never authorizes a value or payment. |
| `spam` | Human-labeled suspicious inquiry flag. The two spam cases do not provide real URLs. |
| `ownerQueue` | Proposed queue: `fundraising`, `partnerships`, `field`, `general`, or `spam-review`. These are not staff IDs or assignments. |
| `replyReviewGoal` | Human check for a future C6 draft. It is not automatically scored. |

The labels need Bryce's review before they become evaluation truth. Do not substitute actual CRM inquiries or beneficiary stories without permission, consent, sanitization, and an approved evaluation plan. The fixture validator catches obvious contact strings, but a regular expression cannot certify that arbitrary text is free of personal information.

## Scoring after C4/C6 exists

[`ai-evaluation.js`](../../server/lib/ai-evaluation.js) exports `validateEvaluationCases` and `scoreInquiryPredictions`. C4 can provide predictions shaped like `{ id, type, pillars, valueHint, spam, ownerQueue }`. Missing fields or `null` are abstentions. The scorer reports **coverage**, accuracy among attempted labels, and accuracy across all 30 cases separately for each field; it also reports spam true/false positives and negatives. The scorer rejects unknown IDs, duplicates, and non-allowlisted prediction fields so raw inquiry text or contact details are not copied into prediction records.

The current S13 sanitizer sends only category labels and excludes inquiry text. It cannot support content-based triage or personalized reply generation from these examples. Before any provider evaluation, approve a separate consent-aware safe-summary contract with Bryce and the team; do not bypass S13 by sending `message` directly. After C4 is implemented under that reviewed contract, freeze its model/prompt/version and run it on these cases through the approved sanitizer and C7 review boundary. Save a predictions file in approved course evidence storage (not committed if it contains service output or private content), then calculate the five label scores. Record counts, dates, model/prompt version, false positives, false negatives, abstentions, and limitations. Ask Bryce to review the labels and examples of errors. For C6, have authorized staff review all 30 draft replies against `replyReviewGoal`, factual support, consent, tone, and the no-send rule; report the rubric and counts rather than claiming that automated text matching establishes safety.

Run the repeatable scorer after obtaining predictions from an approved model path:

```sh
node scripts/score-ai-inquiries.js path/to/predictions.json MODEL_ID PROMPT_VERSION > c9-score.json
```

The predictions file must be a JSON array with one `{ id, type, pillars, valueHint, spam, ownerQueue }` object per case. The report records the model and prompt identifiers, fixture SHA-256, field coverage and accuracy, spam confusion counts, and whether all 30 cases and fields were scored. Exit code 1 means the evaluation is incomplete; exit code 2 means the input is invalid. Keep the model invocation and predictions in approved evidence storage. Record the exact input projection and whether abstentions, retries, or errors occurred. The scorer does not assess reply quality.

Before treating the 30-case score as C9 acceptance evidence, ask Bryce to review the proposed labels and whether the examples are realistic enough. The set is deliberately balanced by category and contains only two spam cases, so its score must not be presented as expected accuracy on real inquiries. Review every C6 reply draft manually against its `replyReviewGoal` and record pass/fail counts and reasons. Document any C4 misclassifications and spam misses. A passing score here does not authorize automatic assignment, sending, or publishing.

No AI provider is configured or called by this preparation. C5 donor newsletters remain on hold while the card and FigJam scope conflict is unresolved.
