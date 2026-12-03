# S7 inquiry acknowledgments and staff alerts

Lot owns [S7](https://trello.com/c/zEasXJZI); Bryce reviews it. This document describes the implementation and its production gate. The feature is opt-in and is not live until the final checks below pass.

## Flow and privacy

1. A successful `POST /api/inquiries` saves the inquiry and queues one acknowledgment in the same PostgreSQL transaction. If the contact already has an authenticated staff owner, it also queues that owner's alert. An inquiry retry reuses the original row and does not enqueue another logical message.
2. A later CRM owner assignment queues alerts for that contact's unanswered inquiries that were created with S7 enabled, in the same transaction as the assignment and its audit record. Older inquiries are not backfilled. Reassigning to the same owner does not create duplicates. Assigning a new owner creates a new owner-specific alert.
3. `inquiry_notification_outbox` stores only recipient addresses and fixed, minimal templates. The staff alert directs the owner to the protected CRM. It contains no inquiry message, beneficiary details, location, or photos.
4. Each Beanstalk instance may run the polling worker. PostgreSQL claims prevent concurrent workers from sending the same row. SES acceptance stores a provider message ID; failures store a safe error code and retry after exponential backoff, up to five attempts. If SES accepts a message just before a worker crashes, it may be sent again after the stale claim expires. Delivery is at least once, not exactly once.

Migration `023_inquiry_notification_outbox.sql` creates the base outbox. Migration `027_inquiry_notification_delivery.sql` adds retry scheduling and provider message IDs. Apply both in numbered order before enabling the feature.

## Production configuration

The runtime requires existing `INTEX_ENABLE_CRM_INTAKE=true` and a valid `INQUIRY_RATE_LIMIT_KEY`. Only after the checks below, set these Beanstalk environment values:

```text
INTEX_ENABLE_INQUIRY_NOTIFICATIONS=true
INQUIRY_SENDER_DOMAIN=intex.lotholmstead.com
INQUIRY_FROM_EMAIL=contact@intex.lotholmstead.com
AWS_REGION=us-west-2
```

The chosen address must be verified by SES in Oregon and match the configured domain. The Beanstalk instance role needs scoped `ses:SendEmail` permission for that identity. No AWS keys belong in app environment variables, the repository, or the browser. If configuration is incomplete, the app fails at startup; if the outbox migration is absent, intake fails closed instead of claiming an inquiry was acknowledged.

Lot approved `intex.lotholmstead.com` as the project sender on December 2, 2026. Public DNS has the three Easy DKIM CNAMEs documented in [Cognito staff setup](COGNITO_STAFF_SETUP.md). As of this check, subdomain SPF and DMARC TXT records were not visible. Verify SES identity status and aligned authentication, set up any needed custom MAIL FROM/DNS records, and confirm controlled Gmail/inbox delivery before enabling production sends. This is also the C10 domain-email gate.

## Verification and handoff

The local disposable PostgreSQL test is `INTEX_S7_TEST_DATABASE_URL=... node --test server/routes/s7-notifications.test.js`. It exercises a new inquiry, retry, owner assignment, separate submitter/staff send failures, retry, non-sensitive bodies, and final outbox rows. Unit tests cover safe templates, SES command shape and error sanitization.

For live acceptance, Bryce and Lot should submit a clearly labeled controlled test inquiry through Contact, then assign it to a controlled Staff account. Read back one inquiry and two outbox rows, check the SES provider IDs and both inboxes, and confirm the messages contain only the fixed templates. Replay the submission and assignment to confirm no extra logical rows. Test each destination's failure and retry in an isolated environment; do not deliberately send a real supporter's mail to a failing address. Record the deployed commit, migration check, DNS/SES evidence, and Bryce's review on the card. Keep S7 In progress until the live delivery checks pass.
