# S6 inquiry protection handoff (preparation)

Updated December 1, 2026. S6 is Lot's live In progress card and Bryce reviews it. The contact and inquiry retry rules are implemented in the opt-in PostgreSQL inquiry handler. This branch adds a shared sliding-window limiter, but the default production entry point still leaves public intake disabled. M12 form and M13/M14 database rollout remain integration gates.

## Identity and persistence contract to agree

1. Normalize an email once on the server using `normalizeInquiryEmail`. Store the canonical value under a database unique constraint for **contacts**. Preserve the submitted display email separately if needed. The helper lowercases both sides and preserves dots and `+` tags; do not apply provider-specific Gmail alias rules. This is a contact matching key, not complete email syntax/deliverability validation.
2. Every *new* inquiry receives a distinct server inquiry ID and references that contact ID. A second message from the same email is another inquiry, not an overwrite of the first.
3. A browser retry of the *same submission* carries the same opaque retry key. A new message gets a new key. Enforce the key with a database unique constraint and an atomic transaction so simultaneous retries do not create duplicate inquiries or extra contacts. A repeated key with different payload/contact should be rejected as a conflict. Agree key retention with Bryce and Matthew before finalizing the API.
4. Agree the M12 request fields, conditional consent/source information, validation errors, and successful persisted response with Matthew and Bryce. Do not send an acknowledgment email until persistence succeeds. S7 needs the resulting inquiry ID and assigned staff owner.

## Rate and spam controls

The opt-in route now requires a shared limiter and rejects startup without one. `createPostgresInquiryRateLimiter` uses PostgreSQL transactions and an advisory lock to make its sliding-window decisions atomic across app instances. It counts every JSON POST in a global bucket and valid normalized emails in a second bucket. Defaults are 60 global attempts and 5 per email per minute; these are provisional operating thresholds to test with realistic traffic. A rejected burst receives HTTP 429 and `Retry-After`; a store failure returns 503 without saving an inquiry. Invalid JSON rejected by Express before the route needs separate edge protection.

The store persists only HMAC-SHA256 bucket digests and timestamps, never raw email, IP address or request bodies. All instances must use the same random secret of at least 32 bytes, supplied through a protected deployment setting; do not commit it. Apply `db/migrations/011_inquiry_rate_attempts.sql` before enabling intake. Expired attempts are deleted during each decision. This avoids trusting proxy-supplied IP headers while the public origin remains open and the proxy path is being redesigned. Revisit identity, limits and upstream protection after the final ALB/CloudFront routing is reviewed.

## Evidence needed for S6 acceptance

- Run the opt-in inquiry route against a disposable PostgreSQL database with the agreed IS 402 schema, migrations 003 and 011, and a shared HMAC key. Verify ordinary and abusive bursts receive the intended responses without dropping accepted messages.
- With Bryce's real PostgreSQL schema, submit two different inquiries from the same email and verify one contact plus two inquiry rows. Repeat the same retry key concurrently and verify exactly one inquiry row. Test mismatched retry payloads as conflicts.
- The limiter's concurrent database test and route-level 429/503 tests run locally. The combined contact/inquiry/rate-limit test and deployment check remain needed before S6 is complete. Document the PR, response codes and database evidence without personal values.
