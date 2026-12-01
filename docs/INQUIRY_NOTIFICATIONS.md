# S7 notification handoff (preparation)

November 30, 2026. S7 is Lot's live Sprint Backlog card, with Bryce as reviewer. This branch prepares two minimal message templates and stable message keys. Tests use an in-memory mock transport. **No message is sent, queued, or configured for delivery.**

## Trigger and message rules

- Generate the plan only **after** the inquiry row and its assigned staff owner are durably saved. Matthew's M12 form, Bryce's M13/M14 inquiry store and S4 assignment supply those facts. An unpersisted or failed inquiry must not trigger an acknowledgment.
- Send one acknowledgment to the submitter and one alert to the assigned staff member. The staff alert says to sign in and review the inquiry; neither message includes free text, beneficiary names, photos, exact locations, or other sensitive details.
- Stable keys (`inquiry ID + message kind + staff ID`) identify each intended delivery. A durable outbox and provider result must use these keys to avoid creating another logical notification on a browser retry. Stable keys alone do **not** guarantee exactly-once email delivery; a provider may accept a message just before the worker crashes. Decide provider idempotency and recovery behavior before sending.
- Persist per-message state such as pending, accepted, failed, retry count and last safe error. Retry transient failures with backoff; keep the inquiry even if mail fails. Never log message bodies or credentials. Confirm what happens when staff assignment changes after an alert.

## External gate

Lot owns the AWS account. The class website hostname `intex.3-08.is404.net` is live, but SRCA has **no domain it owns for email**. C10's sender domain, DNS control and SPF/DKIM/DMARC verification are not complete. Choose a mail provider and test only with controlled recipients after the domain and sender are verified. Production/provider/billable changes require explicit approval under [team instructions](../AGENTS.md).

## Evidence needed before S7 acceptance

1. Submit a test inquiry through the real M12 route. Verify the inquiry and assigned staff owner persist once, even across retries.
2. Verify both intended messages arrive at controlled test recipients with the authenticated sender and no sensitive body content. Record safe delivery IDs/status, not personal contents.
3. Simulate submitter and staff delivery failures separately. Verify status/retry behavior and that the inquiry remains in the database without duplicate logical messages.
4. Have Bryce review the workflow, then record the deployed commit, provider/domain checks and test evidence. Mock transport tests in this branch are preparation only.
