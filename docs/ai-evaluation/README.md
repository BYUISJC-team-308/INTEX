# C9 inquiry evaluation

The live **Product Backlog** C9 card requires at least 30 realistic, privacy-safe inquiries, reviewer-defined labels, predictions, a scoring method, accuracy results, and limitations. An initial Mistral 8B benchmark on the original fixture is in [`c9-bedrock-report.json`](c9-bedrock-report.json). A second, matched comparison of Mistral 8B and Nova Lite on the revised fixture was completed December 3. These runs are exploratory and do **not** establish production C4/C6 quality or complete C9. The named Trello reviewer remains Bryce; Lot asked to take over the review, but his explicit label sign-off and the reviewer change on the card remain to be recorded.

The [matched comparison report](https://docs.google.com/document/d/1Aftt45jn_z6Vkbd-KRYBIBO-HzFaWLn4/edit?usp=drivesdk&ouid=104669076618536681020&rtpof=true&sd=true) and its prediction, metadata, and score JSON files are stored beside Lot's Workflow in the shared Drive folder. Do not compare the original Mistral report's percentages directly with the revised fixture; the dataset changed.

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

See [the label and realism review](LABEL_REVIEW.md). Lot's explicit sign-off is still needed before these become accepted evaluation truth. Do not substitute actual CRM inquiries or beneficiary stories without permission, consent, sanitization, and an approved evaluation plan. The fixture validator catches obvious contact strings, but a regular expression cannot certify that arbitrary text is free of personal information.

## Scoring and synthetic-only benchmark

[`ai-evaluation.js`](../../server/lib/ai-evaluation.js) exports `validateEvaluationCases` and `scoreInquiryPredictions`. C4 can provide predictions shaped like `{ id, type, pillars, valueHint, spam, ownerQueue }`. Missing fields or `null` are abstentions. The scorer reports **coverage**, accuracy among attempted labels, and accuracy across all 30 cases separately for each field; it also reports spam true/false positives and negatives. The scorer rejects unknown IDs, duplicates, and non-allowlisted prediction fields so raw inquiry text or contact details are not copied into prediction records.

The production S13 sanitizer sends only category labels and excludes inquiry text. It cannot support content-based triage or personalized reply generation from live inquiry messages. The live opt-in C4/C6 routes and human C7 approval gate use that category-only boundary. For the exploratory benchmark, `run-c9-bedrock-eval.js` sends **only these validated, hand-written synthetic messages**, one at a time, under the frozen [prompt v1](prompt-v1.txt). It never reads CRM data, sends expected labels, changes the application, or saves provider output in the repository. This synthetic-only evaluation does not approve sending real inquiry text; that still needs a separately reviewed consent-aware safe-summary contract.

Run the synthetic benchmark with `node scripts/run-c9-bedrock-eval.js /path/to/predictions.json 30 MODEL_ID`, then score it as below. The runner defaults to the production Mistral 8B model ID; the Nova Lite comparison passed `us.amazon.nova-lite-v1:0` explicitly. Keep prediction and score artifacts in approved evidence storage. Record dates, model/prompt version, false positives, false negatives, abstentions, and limitations. For C6, authorized staff must review all 30 draft replies against `replyReviewGoal`, factual support, consent, tone, and the no-send rule; automated text matching does not establish safety.

Run the repeatable scorer after obtaining predictions from an approved model path:

```sh
node scripts/score-ai-inquiries.js path/to/predictions.json MODEL_ID PROMPT_VERSION > c9-score.json
```

The predictions file must be a JSON array with one `{ id, type, pillars, valueHint, spam, ownerQueue }` object per case. The report records the model and prompt identifiers, fixture SHA-256, field coverage and accuracy, spam confusion counts, and whether all 30 cases and fields were scored. Exit code 1 means the evaluation is incomplete; exit code 2 means the input is invalid. Keep the model invocation and predictions in approved evidence storage. Record the exact input projection and whether abstentions, retries, or errors occurred. The scorer does not assess reply quality.

Before treating the 30-case score as C9 acceptance evidence, obtain Lot's label/realism sign-off and reconcile the card's named reviewer. The set is deliberately balanced by category and contains only two spam cases, so its score must not be presented as expected accuracy on real inquiries. Record every C4 misclassification and spam miss. A passing score here does not authorize automatic assignment, sending, or publishing.

The production AI provider is configured separately from this offline benchmark; this script does not change its model or permissions.
