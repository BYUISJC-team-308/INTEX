# C9 synthetic label and realism review

December 2, 2026, with Trello status rechecked December 3. Codex performed a consistency review for Lot. Lot can approve or amend these proposed labels; this is not an independent human review. The live card now lists Lot as owner without a named reviewer.

## Rubric

The frozen [prompt v1](prompt-v1.txt) defines the five prediction fields. Type follows the sender's primary role and request. A business offering a workshop stays `business`, and a grant committee stays `funder`. Pillars require explicit evidence in the inquiry. Value hints have precedence: stated amount, then in-kind goods or services, then expressed material or financial interest. Volunteer and academic collaboration are `not-applicable`. Suspected spam goes to review, never automatic deletion. The proposed owner queue is a routing suggestion, not a person or automatic assignment.

## Changes made before evaluation

- Removed “fictional” from the body of C9-001, 006, 013, and 020. The dataset is still explicitly synthetic, but these messages now read more like plausible inbound inquiries.
- Expanded C9-004 and 010 so their support intent is clear, and changed `valueHint` from `unknown` to `interest` in both.
- Expanded C9-016's offered workshop and labeled it `in-kind` rather than generic interest.

## Review findings and limits

- All 30 messages are authored examples. None is a real customer inquiry, and the validator only checks obvious contact strings. The set should not be used to estimate live inquiry prevalence.
- The categories are intentionally balanced, with only two obvious spam messages. A model could score well here and still miss ambiguous or adversarial live messages. The reported spam recall will be based on just two positive cases.
- C9-017 and 018 are business inquiries with donation/sponsorship language. The tie-break rule above resolves them to `business`; a staff reviewer may reasonably prefer a fundraising queue. Record such disagreements before changing the truth labels.
- C9-029 is a general information request about education, so `type=other` and `pillars=[Education]` are intentionally separate.
- No message includes a beneficiary story, name, email, phone, URL, or real organization identifier. Do not replace this dataset with live CRM text without a separate consent and sanitization decision.

## Review decision

Lot approved the revised expected labels on December 3, 2026, after reviewing this rubric and the 30 cases. The labels are suitable as evaluation truth for this **synthetic-only exploratory benchmark**. This owner review is not independent blind adjudication and does not approve sending real inquiry text to an AI service or satisfy the production S13 safe-summary gate.
