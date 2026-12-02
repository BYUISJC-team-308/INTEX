# R8 PostgreSQL setup

The base uses the team's [20-table ERD](https://drive.google.com/file/d/1Pa90pJOL_B_pM1brGIL7eIgP-CqXs5su/view) and [IS 402 setup SQL](https://drive.google.com/file/d/1RB_PvJiEb-PwJ3LRbYeK7WzWrDCvMJfP/view). Use the checked-in SQL files below for the course submission. They preserve the base DDL while replacing the classroom reset and its sample rows.

| File | Purpose |
| --- | --- |
| [create.sql](create.sql) | Creates the 20 base tables, indexes, and metric trigger in a transaction. Stops if the public schema already has tables. |
| [reference.sql](reference.sql) | Loads reference values for pillars, support types, locations, and metric mappings. Safe to rerun. |
| [populate.sql](populate.sql) | Adds fictional CRM and pending field-report examples to a disposable database. Uses reserved email and image domains and synthetic coordinates. |
| [verify.sql](verify.sql) | Checks the 20 tables, CRM and field joins, and rejection of invalid writes. |

## Clean-database rehearsal

From the repository root, point PostgreSQL's connection settings at a disposable local PostgreSQL 15+ instance. Create a fresh database for each rehearsal.

```sh
createdb intex_r8_rehearsal
psql -X -v ON_ERROR_STOP=1 -d intex_r8_rehearsal \
  -f db/bootstrap/create.sql -f db/bootstrap/reference.sql \
  -f db/bootstrap/populate.sql -f db/bootstrap/verify.sql
```

The last statement should report that 20 base tables, CRM and field relationships, and four constraint checks passed. The checks cover duplicate offline report IDs, consent attached to another report's photo, minor consent without a guardian, and an incompatible metric. The sample data is loaded once per fresh rehearsal database. The verification writes are rolled back.

On PostgreSQL 18.6, the clean rehearsal passed all of these checks. A second clean database loaded reference data twice, applied 001–019 and 021, and had 39 tables with empty staff, inquiry, field-report, and story tables. The app role had DML on all tables, successfully inserted an identity-backed record, and lacked schema creation privileges. The sample script refused that database, and the create script refused a second run against its populated schema.

## R12 installation handoff

Lot coordinates the install. Using the existing controlled connection as `intexadmin`, confirm the target database and empty public schema and verify the configured default grants for `intex_app`. Run `create.sql`, then `reference.sql`, with `psql -X -v ON_ERROR_STOP=1`. Use `populate.sql` only in the disposable rehearsal.

Next, apply reviewed repository migrations 001–019 in numeric order, then `021_website_stories.sql`. Contact uses migrations 003 and 011. Verify the app role can read and write its tables and use the identity sequences, then verify Contact persistence and signed-in publishing with a signed-out read before enabling these routes for users.

Migration 020 is tied to the separate mobile sync PR. Migration 022 is blocked on the current clean install because migration 006 already created `staff_audit_event` with a different layout. Leave 022 pending until the M25 schema is reconciled and retested.
