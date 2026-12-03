#!/usr/bin/env node
/**
 * One-time idempotent script to replace deprecated organization abbreviations
 * (SRCA, SR&C, SR & C, SC&A, S.R.C.A.) in already-published PostgreSQL content
 * rows with ORG_SHORT_NAME from server/lib/org-brand.js, recording a version
 * history / audit entry attributed to "system".
 *
 * Usage:
 *   DATABASE_URL=postgres://... node scripts/update-org-short-name.js [--dry-run]
 */

import { randomUUID } from 'node:crypto';
import { database } from '../server/lib/database.js';
import { ORG_SHORT_NAME, normalizeOrgShortName } from '../server/lib/org-brand.js';
import { createAuditEvent } from '../server/lib/audit-event.js';

function normalizeDeep(value) {
  if (typeof value === 'string') return normalizeOrgShortName(value, ORG_SHORT_NAME);
  if (Array.isArray(value)) return value.map(normalizeDeep);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, normalizeDeep(v)]));
  }
  return value;
}

async function run() {
  const dryRun = process.argv.includes('--dry-run');
  const pool = database();
  const client = await pool.connect();
  let updatedFields = 0;
  let updatedStories = 0;

  try {
    await client.query('BEGIN');

    // 1. website_page_content (published & draft values)
    const tableCheck = await client.query(
      "SELECT to_regclass('public.website_page_content') AS tbl, to_regclass('public.website_page_version') AS ver"
    );
    if (tableCheck.rows[0]?.tbl) {
      const { rows } = await client.query(
        'SELECT field_id, published_value, draft_value FROM website_page_content'
      );
      const changedMap = {};
      for (const row of rows) {
        const nextPub = row.published_value == null ? null : normalizeOrgShortName(row.published_value);
        const nextDraft = row.draft_value == null ? null : normalizeOrgShortName(row.draft_value);
        if (nextPub !== row.published_value || nextDraft !== row.draft_value) {
          updatedFields += 1;
          if (nextPub !== row.published_value) changedMap[row.field_id] = nextPub;
          if (!dryRun) {
            await client.query(
              'UPDATE website_page_content SET published_value = $2, draft_value = $3 WHERE field_id = $1',
              [row.field_id, nextPub, nextDraft]
            );
          }
        }
      }
      if (updatedFields > 0 && !dryRun && tableCheck.rows[0]?.ver) {
        await client.query(
          `INSERT INTO website_page_version (label, scope, detail, actor_name, changes)
           VALUES ($1, $2, $3, $4, $5::jsonb)`,
          [
            `Standardized organization short name to ${ORG_SHORT_NAME}`,
            'All pages',
            `Updated ${updatedFields} stored content field(s)`,
            'system',
            JSON.stringify(changedMap),
          ]
        ).catch(() => {});
      }
    }

    // 2. website_story (published & draft jsonb)
    const storyCheck = await client.query("SELECT to_regclass('public.website_story') AS tbl");
    if (storyCheck.rows[0]?.tbl) {
      const { rows } = await client.query('SELECT story_id, published, draft FROM website_story');
      for (const row of rows) {
        const nextPub = row.published ? normalizeDeep(row.published) : null;
        const nextDraft = row.draft ? normalizeDeep(row.draft) : null;
        if (
          JSON.stringify(nextPub) !== JSON.stringify(row.published) ||
          JSON.stringify(nextDraft) !== JSON.stringify(row.draft)
        ) {
          updatedStories += 1;
          if (!dryRun) {
            await client.query(
              'UPDATE website_story SET published = $2::jsonb, draft = $3::jsonb, revision = revision + 1 WHERE story_id = $1',
              [row.story_id, nextPub ? JSON.stringify(nextPub) : null, nextDraft ? JSON.stringify(nextDraft) : null]
            );
          }
        }
      }
    }

    // 3. Record system audit event when mutations occurred
    const auditCheck = await client.query("SELECT to_regclass('public.staff_audit_event') AS tbl");
    if (!dryRun && auditCheck.rows[0]?.tbl && (updatedFields > 0 || updatedStories > 0)) {
      const event = createAuditEvent({
        requestId: randomUUID(),
        actorId: 'system',
        surface: 'admin',
        action: 'website.org_short_name_standardized',
        targetType: 'website_content',
        targetId: ORG_SHORT_NAME,
        outcome: 'allowed',
      });
      await client.query(
        'INSERT INTO staff_audit_event (request_id, occurred_at, event) VALUES ($1, $2, $3)',
        [event.requestId, event.occurredAt, event]
      );
    }

    if (dryRun) {
      await client.query('ROLLBACK');
    } else {
      await client.query('COMMIT');
    }

    console.log(
      `${dryRun ? '[DRY RUN] ' : ''}Standardized to "${ORG_SHORT_NAME}": ${updatedFields} content field(s), ${updatedStories} story row(s).`
    );
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Failed to standardize organization short name:', error.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

run();
