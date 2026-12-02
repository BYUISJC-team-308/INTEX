# Schema Reference: Our Businesses & University Project Board (3NF)

This document summarizes the PostgreSQL tables added by migrations `024_businesses.sql` and `025_university_board_extended.sql`, building additively on the R8 base schema (`db/bootstrap/create.sql`) and existing university migrations (`008`–`010`).

All tables use surrogate integer primary keys (`GENERATED ALWAYS AS IDENTITY`), explicit foreign keys, and `CHECK` constraints so unapproved, unconsented, or invalid rows cannot pass into public reads.

## 1. Our Businesses (`db/migrations/024_businesses.sql`)

| Table | Primary Key | Foreign Keys | Key Columns & Constraints |
| --- | --- | --- | --- |
| `business_status` | `status_code` (natural lookup key: `exploring`, `planning`, `pilot_active`, `operating`, `paused`) | — | `label`, `stage_order` (`1..4` or `NULL` for `paused`), `stage_description` |
| `business` | `business_id` | `pillar_id → pillar`, `status_code → business_status`, `project_id → project_or_business` (nullable), `created_by_staff_id → staff_user`, `approved_by_staff_id → staff_user` | `slug` (UNIQUE), `name`, `summary`, `location_description`, nullable `start_date`, paired `employees_count` + `employees_as_of`, `how_it_works`, paired `monthly_revenue_sbd` + `monthly_costs_sbd` + `financials_as_of` + `financials_source`, `pending_client_confirmation`, `approved` + `published_at` |
| `business_photo` | `business_photo_id` | `business_id → business` (`ON DELETE CASCADE`) | `photo_url`, `alt_text`, `caption`, `consent_id` (NOT NULL), `is_minor`, `guardian_consent_recorded` (required if `is_minor = TRUE`), `display_order`, `approved`, `withdrawn_at` |
| `business_update` | `business_update_id` | `business_id → business` (`ON DELETE CASCADE`), `recorded_by_staff_id → staff_user` | `update_date`, `summary`, `approved` + `published_at` |

### Relationships
- `business_status 1 — * business` (status drives the 4-stage self-sustaining progress indicator).
- `pillar 1 — * business` (normally `Job creation`).
- `project_or_business 1 — 0..1 business` (optional link for future field-report / map integration).
- `business 1 — * business_photo` (only `approved = TRUE AND withdrawn_at IS NULL` photos appear publicly).
- `business 1 — * business_update` (only `approved = TRUE AND published_at IS NOT NULL` updates appear publicly).

## 2. University Project Board (`008`–`010` + `025_university_board_extended.sql`)

| Table | Primary Key | Foreign Keys | Key Columns & Constraints |
| --- | --- | --- | --- |
| `university_problem` *(008 + 025)* | `problem_id` | `pillar_id → pillar`, `created_by_staff_id → staff_user`, `published_by_staff_id → staff_user` | `slug` (UNIQUE), `title`, `summary`, `description`, `desired_outcome`, `constraints_text`, `sr_c_support`, `milestones_outline`, `deadline`, `status` (`draft`, `open`, `closed`, `awarded`), `is_sample` (excluded from production public reads), `approved`, `published_at` |
| `university_problem_skill` *(025)* | `(problem_id, skill_name)` | `problem_id → university_problem` (`ON DELETE CASCADE`) | Normalized list of wanted skills per problem (no comma-separated blobs). |
| `university_application` *(008 + 025)* | `application_id` | `problem_id → university_problem` | `team_name`, `university_program`, `contact_name`, `contact_email` (lowercased, `UNIQUE (problem_id, contact_email)`), `advisor_course`, `proposal` (team approach), `experience`, `timeline`, `funding_request`, `local_fit`, `consent_contact`, `newsletter_opt_in`, `application_status` (`new`, `under_review`, `shortlisted`, `approved`, `declined`, `withdrawn`), `retry_key` (UNIQUE), `received_at` |
| `university_application_member` *(025)* | `member_id` | `application_id → university_application` (`ON DELETE CASCADE`) | `member_name`, `member_role`, `display_order` (normalized team roster). |
| `review_rubric_criterion` *(025)* | `criterion_id` | — | `rubric_version`, `criterion_key`, `label`, `description`, `min_score`, `max_score`, `display_order`, `UNIQUE (rubric_version, criterion_key)` |
| `university_application_score` *(025)* | `score_id` | `application_id → university_application`, `criterion_id → review_rubric_criterion`, `reviewer_staff_id → staff_user` | `score` (`1..5`), `comment`, `scored_at`, `UNIQUE (application_id, criterion_id, reviewer_staff_id)` |
| `university_application_review` *(009, existing)* | `application_id` | `application_id → university_application`, `scored_by_staff_id → staff_user`, `approved_by_staff_id → staff_user` | Aggregated 4-criterion rubric summary and admin approval lock used by the existing admin scoring UI. |
| `university_application_status_history` *(025)* | `history_id` | `application_id → university_application`, `changed_by_staff_id → staff_user` | `previous_status`, `new_status`, `reason`, `changed_at` |
| `university_milestone` *(010, existing)* | `milestone_id` | `application_id → university_application_review`, `created_by_staff_id → staff_user`, `status_changed_by_staff_id → staff_user` | `title`, `target_date`, `status` (`planned`, `in_progress`, `complete`), `revision` |
| `university_milestone_report` *(010, existing)* | `report_id` | `milestone_id → university_milestone`, `recorded_by_staff_id → staff_user` | `reported_on`, `summary`, `recorded_at` |
| `university_funding_release` *(010, existing)* | `release_id` | `milestone_id → university_milestone`, `recorded_by_staff_id → staff_user` | `released_on`, `amount_sbd`, `reference` (`UNIQUE (milestone_id, lower(reference))`), `recorded_at` |

## 3. Seed Data & Production Safeguards

- `db/seeds/001_businesses_and_university_samples.sql` seeds the three client-briefed pilot/exploratory businesses with `NULL` for unconfirmed start dates, employee counts, and financials, plus three sample university problems explicitly marked `is_sample = TRUE`.
- Public read queries filter `approved = TRUE AND published_at IS NOT NULL` and exclude `is_sample = TRUE` in production.
- No payment-provider tables or credentials are stored; `university_funding_release` records accounting references only.
