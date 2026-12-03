# CRM data operations

The IS 402 normalization workbook and ERD separate a supporter from its inquiries, staff notes, related
contacts, and lookup tables. Migration 017 preserves those relationships and adds an archive timestamp
and child revisions. No workbook or ERD source file was changed.

| Tables | Operations and ownership |
| --- | --- |
| `supporter` | Intake matches normalized primary email. Editors and admins can create and edit profiles and relationship state. Admins archive and restore. Archiving preserves the email key, inquiries, and notes. |
| `supporter_note`, `supporter_contact` | Staff can add notes and related contacts. Editors can revise notes they authored and edit related contacts. Admins may edit all notes and remove either kind of record. |
| `inquiry`, `inquiry_pillar`, `inquiry_support_type`, `inquiry_donor_detail`, `inquiry_university_detail` | Submitted data is written together by intake and retained with the original message and consent. Editors and admins can log the first human response with a channel. Migration 019 records its timestamp and staff reference and indexes unanswered inquiries. The UI has no generic deletion or editing of submitted evidence. |
| `organization`, `country_state`, `pillar`, `support_type` | Controlled option data. Intake links or creates organizations and locations, and profile editing resolves locations through the same unique key. Taxonomy changes require an explicit data-maintenance workflow. |
| `staff_user`, staff session tables, `inquiry_rate_attempt`, `staff_audit_event` | Identity, security, and audit data use their owning services. They are excluded from generic CRM editing. |

The primary email is the intake match key. Profile edits retain it to preserve repeat-submitter history.
Admin archive is reversible. Additional contact and note removal require the current revision and write an
audit event containing the action and record ID in the same transaction. The audit event omits contact data.

Filters, CSV export, normalized email, deduplication, the intake limiter, and five-business-day response
tracking continue to use the existing routes. Client holiday exceptions and live email delivery are
separate follow-ups. This card covers CRM maintenance, with field, consent, university and content tables
using their own workflows. Review the workbook and ERD change with the data owner before updating course artifacts.

The follow-up queue includes each unanswered inquiry regardless of its contact's relationship status.
The contact directory shows follow-up counts separately from relationship and owner. Opening a contact
shows one inquiry at a time, with reply and response logging actions together. Search the directory by
name or primary email. Expand Filters to narrow by inquiry type, relationship, pillar, or owner.
Clear filters removes both the text search and the advanced selections. The admin CSV uses the applied
search and filters. Related contacts appear on the main contact record, with edits and removal using
the same staff role and confirmation requirements described above.
Opening a mail or phone app and copying the address are local actions. A verified editor or admin must
save a response to record it. Existing first-response timestamps remain valid where the staff member and
channel were previously unrecorded.

## Contact details and note drafts

Use **Edit contact details** to save a profile. CRM formats US and Canadian phone numbers as `(801)-555-0123`. For other countries, enter the number with its country code, such as `+677`. An unchanged legacy number remains on the record until staff replace it. The **Secondary email** field appears after migration 030. Incoming inquiries continue to match the primary address.

Under **Staff notes**, use **Save note draft** to create a draft. Editors can edit or discard their own pending drafts. Admins can edit, discard or approve any pending draft. Approval adds the current draft to the contact's notes. If a draft has changed since the page loaded, refresh before taking another action.
