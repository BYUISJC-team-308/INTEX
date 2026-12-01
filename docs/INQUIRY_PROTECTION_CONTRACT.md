# S6 inquiry protection handoff (preparation)

November 30, 2026. S6 is Lot's live Sprint Backlog card and Bryce reviews it. This branch provides reusable email identity and retry-key rules plus a sliding-window rate decision. It does **not** create a live public inquiry endpoint, persist contacts, or enforce a rate limit in production. Matthew's M12 form and Bryce's M13/M14 contact/inquiry model remain integration gates.

## Identity and persistence contract to agree

1. Normalize an email once on the server using `normalizeInquiryEmail`. Store the canonical value under a database unique constraint for **contacts**. Preserve the submitted display email separately if needed. The helper lowercases both sides and preserves dots and `+` tags; do not apply provider-specific Gmail alias rules. This is a contact matching key, not complete email syntax/deliverability validation.
2. Every *new* inquiry receives a distinct server inquiry ID and references that contact ID. A second message from the same email is another inquiry, not an overwrite of the first.
3. A browser retry of the *same submission* carries the same opaque retry key. A new message gets a new key. Enforce the key with a database unique constraint and an atomic transaction so simultaneous retries do not create duplicate inquiries or extra contacts. A repeated key with different payload/contact should be rejected as a conflict. Agree key retention with Bryce and Matthew before finalizing the API.
4. Agree the M12 request fields, conditional consent/source information, validation errors, and successful persisted response with Matthew and Bryce. Do not send an acknowledgment email until persistence succeeds. S7 needs the resulting inquiry ID and assigned staff owner.

## Rate and spam controls

The `rateWindowDecision` helper describes a sliding-window policy and is tested for bursts and recovery. The live route still needs an **atomic shared store** keyed by a privacy-conscious client identity, plus a controlled HTTP 429 response with `Retry-After`. An in-process counter would split across the course-required load-balanced instances and is not acceptable as the final control. Decide proxy/IP handling, abuse thresholds and retention before wiring the route. Avoid exposing whether a contact already exists in public responses. Record denied attempts without storing inquiry bodies in logs.

## Evidence needed for S6 acceptance

- Integrate the guard into Matthew's actual inquiry route. Verify ordinary and abusive bursts receive the intended responses without dropping accepted messages.
- With Bryce's real PostgreSQL schema, submit two different inquiries from the same email and verify one contact plus two inquiry rows. Repeat the same retry key concurrently and verify exactly one inquiry row. Test mismatched retry payloads as conflicts.
- Run these checks on a safe environment with the actual shared rate store and document the PR, response codes and database evidence. Pure helper tests in this branch do not clear those gates.
