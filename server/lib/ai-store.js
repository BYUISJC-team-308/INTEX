import { randomUUID } from 'node:crypto';
import { createAuditEvent } from './audit-event.js';
import { authorizeAiRelease, createAiApproval } from './ai-approval.js';
import { getVerifiedStaff } from './staff-access.js';

const TYPES = new Set(['donor', 'funder', 'university', 'business', 'volunteer/mentor', 'other']);
const PILLARS = new Set(['Education', 'Basic Human Needs', 'Job Creation']);
const VALUE_HINTS = new Set(['amount-stated', 'in-kind', 'interest', 'not-applicable', 'unknown']);
const OWNER_QUEUES = new Set(['fundraising', 'partnerships', 'field', 'general', 'spam-review']);

function mapDraftRow(row) {
  if (!row) return null;
  return {
    id: row.draft_id,
    revision: row.revision,
    kind: row.kind,
    source: row.source,
    inquiryId: row.inquiry_id,
    modelId: row.model_id,
    text: row.draft_text,
    sourceLinks: Array.isArray(row.source_links) ? row.source_links : [],
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapApprovalRow(row) {
  if (!row) return null;
  return {
    draftId: row.draft_id,
    revision: row.revision,
    kind: row.kind,
    contentHash: row.content_hash,
    approvedBy: row.approved_by,
    approvedAt: row.approved_at,
    status: row.status,
    sentOrPublishedAt: row.sent_or_published_at,
    providerMessageId: row.provider_message_id,
  };
}

async function resolveStaffUserId(client, authSubject) {
  const { rows } = await client.query(
    'SELECT staff_user_id FROM staff_user WHERE auth_subject = $1',
    [authSubject],
  );
  return rows[0]?.staff_user_id ?? null;
}

async function writeAudit(client, res, action, targetType, targetId) {
  const event = createAuditEvent({
    requestId: randomUUID(),
    actorId: getVerifiedStaff(res).staffId,
    surface: 'admin',
    action,
    targetType,
    targetId: String(targetId),
    outcome: 'allowed',
  });
  await client.query(
    'INSERT INTO staff_audit_event (request_id, occurred_at, event) VALUES ($1, $2, $3)',
    [event.requestId, event.occurredAt, event],
  );
}

export async function loadInquiryForAi(pool, inquiryId) {
  const { rows } = await pool.query(`
    SELECT i.inquiry_id AS id,
      i.inquiry_type AS "inquiryType",
      i.contact_consent AS "contactConsent",
      i.ai_use_consent AS "aiUseConsent",
      i.ai_use_consent_granted_at AS "aiUseConsentGrantedAt",
      i.ai_use_consent_withdrawn_at AS "aiUseConsentWithdrawnAt",
      s.supporter_id AS "supporterId",
      s.email AS "recipientEmail",
      s.full_name AS "recipientName",
      ARRAY(SELECT p.pillar_name FROM inquiry_pillar ip JOIN pillar p USING (pillar_id)
        WHERE ip.inquiry_id = i.inquiry_id ORDER BY p.pillar_name) AS pillars,
      ARRAY(SELECT t.support_type_name FROM inquiry_support_type ist JOIN support_type t USING (support_type_id)
        WHERE ist.inquiry_id = i.inquiry_id ORDER BY t.support_type_name) AS "supportTypes"
    FROM inquiry i
    JOIN supporter s USING (supporter_id)
    WHERE i.inquiry_id = $1
  `, [inquiryId]);
  const row = rows[0];
  if (!row) return null;
  return {
    ...row,
    aiUseConsent: row.aiUseConsent && row.aiUseConsentGrantedAt
      ? {
          scope: 'inquiry_assistance',
          grantedAt: new Date(row.aiUseConsentGrantedAt).toISOString(),
          withdrawnAt: row.aiUseConsentWithdrawnAt
            ? new Date(row.aiUseConsentWithdrawnAt).toISOString() : null,
        }
      : null,
  };
}

export async function listInquiryAiState(pool, inquiryId) {
  const [triage, drafts] = await Promise.all([
    pool.query(`
      SELECT proposal_id AS id, inquiry_id AS "inquiryId", input_schema AS "inputSchema",
        model_id AS "modelId", suggested_type AS "suggestedType", suggested_pillars AS "suggestedPillars",
        suggested_value_hint AS "suggestedValueHint", suggested_spam AS "suggestedSpam",
        suggested_owner_queue AS "suggestedOwnerQueue", status,
        override_type AS "overrideType", override_pillars AS "overridePillars",
        override_value_hint AS "overrideValueHint", override_spam AS "overrideSpam",
        override_owner_queue AS "overrideOwnerQueue", override_reason AS "overrideReason",
        reviewed_at AS "reviewedAt", created_at AS "createdAt"
      FROM ai_triage_proposal
      WHERE inquiry_id = $1
      ORDER BY proposal_id DESC
      LIMIT 10
    `, [inquiryId]),
    pool.query(`
      SELECT d.*, a.content_hash, a.approved_by, a.approved_at, a.status AS approval_status,
        a.sent_or_published_at, a.provider_message_id
      FROM ai_draft d
      LEFT JOIN ai_approval a ON a.draft_id = d.draft_id AND a.revision = d.revision
      WHERE d.inquiry_id = $1
      ORDER BY d.updated_at DESC
      LIMIT 10
    `, [inquiryId]),
  ]);
  return {
    triageProposals: triage.rows,
    replyDrafts: drafts.rows.map((row) => ({
      ...mapDraftRow(row),
      approval: row.approved_by ? mapApprovalRow(row) : null,
    })),
  };
}

export async function saveTriageProposal(pool, res, inquiryId, { modelId, inputSchema, proposal }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(`
      INSERT INTO ai_triage_proposal (
        inquiry_id, input_schema, model_id,
        suggested_type, suggested_pillars, suggested_value_hint, suggested_spam, suggested_owner_queue
      ) VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8)
      RETURNING proposal_id AS id, inquiry_id AS "inquiryId", input_schema AS "inputSchema",
        model_id AS "modelId", suggested_type AS "suggestedType", suggested_pillars AS "suggestedPillars",
        suggested_value_hint AS "suggestedValueHint", suggested_spam AS "suggestedSpam",
        suggested_owner_queue AS "suggestedOwnerQueue", status, created_at AS "createdAt"
    `, [
      inquiryId,
      inputSchema,
      modelId,
      proposal.type,
      JSON.stringify(proposal.pillars),
      proposal.valueHint,
      proposal.spam,
      proposal.ownerQueue,
    ]);
    await writeAudit(client, res, 'ai.triage_suggest', 'inquiry', inquiryId);
    await client.query('COMMIT');
    return rows[0];
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function reviewTriageProposal(pool, res, proposalId, decision) {
  if (!decision || !['accepted', 'overridden', 'dismissed'].includes(decision.status)) {
    throw new TypeError('Invalid triage review status');
  }
  if (decision.status === 'overridden') {
    if (decision.type != null && !TYPES.has(decision.type)) throw new TypeError('Invalid override type');
    if (decision.pillars != null && (!Array.isArray(decision.pillars)
      || decision.pillars.some((p) => !PILLARS.has(p)))) throw new TypeError('Invalid override pillars');
    if (decision.valueHint != null && !VALUE_HINTS.has(decision.valueHint)) {
      throw new TypeError('Invalid override valueHint');
    }
    if (decision.spam != null && typeof decision.spam !== 'boolean') {
      throw new TypeError('Invalid override spam');
    }
    if (decision.ownerQueue != null && !OWNER_QUEUES.has(decision.ownerQueue)) {
      throw new TypeError('Invalid override ownerQueue');
    }
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const staffUserId = await resolveStaffUserId(client, getVerifiedStaff(res).staffId);
    const { rows } = await client.query(`
      UPDATE ai_triage_proposal SET
        status = $2,
        override_type = $3,
        override_pillars = $4::jsonb,
        override_value_hint = $5,
        override_spam = $6,
        override_owner_queue = $7,
        override_reason = $8,
        reviewed_by = $9,
        reviewed_at = statement_timestamp()
      WHERE proposal_id = $1
      RETURNING proposal_id AS id, inquiry_id AS "inquiryId", status,
        override_type AS "overrideType", override_pillars AS "overridePillars",
        override_value_hint AS "overrideValueHint", override_spam AS "overrideSpam",
        override_owner_queue AS "overrideOwnerQueue", override_reason AS "overrideReason",
        reviewed_at AS "reviewedAt"
    `, [
      proposalId,
      decision.status,
      decision.type ?? null,
      decision.pillars ? JSON.stringify(decision.pillars) : null,
      decision.valueHint ?? null,
      decision.spam ?? null,
      decision.ownerQueue ?? null,
      typeof decision.reason === 'string' ? decision.reason.trim().slice(0, 500) || null : null,
      staffUserId,
    ]);
    if (!rows[0]) {
      await client.query('ROLLBACK');
      return null;
    }
    await writeAudit(client, res, `ai.triage_${decision.status}`, 'ai_triage_proposal', proposalId);
    await client.query('COMMIT');
    return rows[0];
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function saveAiDraft(pool, res, { draft, modelId, inquiryId = null }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const staffUserId = await resolveStaffUserId(client, getVerifiedStaff(res).staffId);
    const { rows } = await client.query(`
      INSERT INTO ai_draft (
        draft_id, revision, kind, source, inquiry_id, model_id, draft_text, source_links, status, created_by
      ) VALUES ($1, $2, $3, $9, $4, $5, $6, $7::jsonb, 'pending_review', $8)
      RETURNING *
    `, [
      draft.id,
      draft.revision,
      draft.kind,
      inquiryId,
      modelId,
      draft.text,
      JSON.stringify(draft.sourceLinks ?? []),
      staffUserId,
      draft.source,
    ]);
    await writeAudit(client, res, `ai.draft_create_${draft.kind}`, 'ai_draft', draft.id);
    await client.query('COMMIT');
    return mapDraftRow(rows[0]);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function latestNewsletterDraft(pool) {
  const { rows } = await pool.query(
    "SELECT * FROM ai_draft WHERE kind = 'public_content' AND status IN ('pending_review', 'approved') ORDER BY updated_at DESC, draft_id DESC LIMIT 1",
  );
  return mapDraftRow(rows[0]);
}

export async function updateAiDraftText(pool, res, draftId, text, revision = null) {
  if (typeof text !== 'string' || !text.trim() || text.length > 8000 || text.includes('\0')) {
    throw new TypeError('Draft text must be non-empty and under 8000 characters');
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(`
      UPDATE ai_draft
      SET draft_text = $2,
          revision = revision + 1,
          status = 'pending_review',
          updated_at = statement_timestamp()
      WHERE draft_id = $1 AND status IN ('pending_review', 'approved')
        AND ($3::int IS NULL OR revision = $3) AND ($4::bool OR kind <> 'public_content')
      RETURNING *
    `, [draftId, text.trim(), revision, getVerifiedStaff(res).role === 'admin']);
    if (!rows[0]) {
      await client.query('ROLLBACK');
      return null;
    }
    await client.query(
      "UPDATE ai_approval SET status = 'revoked' WHERE draft_id = $1 AND status = 'approved'",
      [draftId],
    );
    await writeAudit(client, res, 'ai.draft_edit', 'ai_draft', draftId);
    await client.query('COMMIT');
    return mapDraftRow(rows[0]);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function approveAiDraft(pool, res, draftId, { confirmed, revision = null } = {}) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query('SELECT * FROM ai_draft WHERE draft_id = $1 FOR UPDATE', [draftId]);
    const draft = mapDraftRow(rows[0]);
    if (!draft) {
      await client.query('ROLLBACK');
      return null;
    }
    if (revision !== null && revision !== draft.revision) throw new Error('draft_revision_changed');
    const approval = createAiApproval(res, draft, { confirmed });
    await client.query(
      "UPDATE ai_draft SET status = 'approved', updated_at = statement_timestamp() WHERE draft_id = $1",
      [draftId],
    );
    await client.query(`
      INSERT INTO ai_approval (draft_id, revision, kind, content_hash, approved_by, approved_at, status)
      VALUES ($1, $2, $3, $4, $5, $6, 'approved')
      ON CONFLICT (draft_id, revision) DO UPDATE SET
        content_hash = EXCLUDED.content_hash,
        approved_by = EXCLUDED.approved_by,
        approved_at = EXCLUDED.approved_at,
        status = 'approved'
    `, [approval.draftId, approval.revision, approval.kind, approval.contentHash, approval.approvedBy, approval.approvedAt]);
    await writeAudit(client, res, `ai.draft_approve_${draft.kind}`, 'ai_draft', draftId);
    await client.query('COMMIT');
    return { draft: { ...draft, status: 'approved' }, approval };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function releaseAndSendInquiryReply(pool, res, draftId, { sendEmail } = {}) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(`
      SELECT d.*, a.content_hash, a.approved_by, a.approved_at, a.status AS approval_status,
        i.contact_consent, s.email AS recipient_email
      FROM ai_draft d
      LEFT JOIN ai_approval a ON a.draft_id = d.draft_id AND a.revision = d.revision
      LEFT JOIN inquiry i ON i.inquiry_id = d.inquiry_id
      LEFT JOIN supporter s ON s.supporter_id = i.supporter_id
      WHERE d.draft_id = $1
      FOR UPDATE OF d
    `, [draftId]);
    const row = rows[0];
    if (!row) {
      await client.query('ROLLBACK');
      return null;
    }
    const draft = mapDraftRow(row);
    const approval = row.approved_by ? mapApprovalRow(row) : null;
    const authorized = authorizeAiRelease(res, draft, approval);
    if (draft.kind !== 'inquiry_reply' || !row.inquiry_id || !row.contact_consent || !row.recipient_email) {
      throw new Error('Inquiry contact consent and recipient are required before sending');
    }
    if (typeof sendEmail !== 'function') {
      throw new Error('Email transport is not configured for AI inquiry replies');
    }
    const sendResult = await sendEmail({
      to: row.recipient_email,
      subject: 'Re: Your inquiry to Solomon Rise & Care',
      text: authorized.text,
    });
    const staffUserId = await resolveStaffUserId(client, getVerifiedStaff(res).staffId);
    await client.query(
      "UPDATE ai_draft SET status = 'sent', updated_at = statement_timestamp() WHERE draft_id = $1",
      [draftId],
    );
    await client.query(
      'UPDATE ai_approval SET sent_or_published_at = statement_timestamp(), provider_message_id = $3 WHERE draft_id = $1 AND revision = $2',
      [draftId, draft.revision, sendResult?.messageId ?? null],
    );
    await client.query(`
      UPDATE inquiry SET
        first_staff_response_at = COALESCE(first_staff_response_at, statement_timestamp()),
        first_staff_response_by = COALESCE(first_staff_response_by, $2),
        first_staff_response_channel = COALESCE(first_staff_response_channel, 'email')
      WHERE inquiry_id = $1
    `, [row.inquiry_id, staffUserId]);
    await writeAudit(client, res, 'ai.reply_send', 'ai_draft', draftId);
    await client.query('COMMIT');
    return { sent: true, draftId, revision: draft.revision, messageId: sendResult?.messageId ?? null };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function releaseNewsletterDraft(pool, res, draftId, revision = null) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(`
      SELECT d.*, a.content_hash, a.approved_by, a.approved_at, a.status AS approval_status
      FROM ai_draft d
      LEFT JOIN ai_approval a ON a.draft_id = d.draft_id AND a.revision = d.revision
      WHERE d.draft_id = $1
      FOR UPDATE OF d
    `, [draftId]);
    const row = rows[0];
    if (!row) {
      await client.query('ROLLBACK');
      return null;
    }
    const draft = mapDraftRow(row);
    const approval = row.approved_by ? mapApprovalRow(row) : null;
    const authorized = authorizeAiRelease(res, draft, approval);
    if (revision !== null && revision !== draft.revision) throw new Error('draft_revision_changed');
    if (draft.kind !== 'public_content') {
      throw new Error('Only public_content drafts can be published here');
    }
    await client.query(
      "UPDATE ai_draft SET status = 'published', updated_at = statement_timestamp() WHERE draft_id = $1",
      [draftId],
    );
    await client.query(
      'UPDATE ai_approval SET sent_or_published_at = statement_timestamp() WHERE draft_id = $1 AND revision = $2',
      [draftId, draft.revision],
    );
    await writeAudit(client, res, 'ai.newsletter_publish', 'ai_draft', draftId);
    await client.query('COMMIT');
    return { published: true, draftId, revision: draft.revision, text: authorized.text, sourceLinks: draft.sourceLinks };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function listApprovedNewsletterSources(pool) {
  const { rows } = await pool.query(`
    SELECT 'entry-' || e.field_entry_id::text AS id,
      'Approved field update' AS title,
      coalesce((
        SELECT string_agg(p.pillar_name, ', ' ORDER BY p.pillar_name)
        FROM field_entry_pillar fep
        JOIN pillar p USING (pillar_id)
        WHERE fep.field_entry_id = e.field_entry_id
      ), 'General') AS pillar,
      trim(r.public_map_summary) AS summary,
      'approved' AS status,
      'granted' AS "photoConsent",
      '/about#sr-work' AS "sourceUrl"
    FROM field_entry e
    JOIN field_entry_review r USING (field_entry_id, revision)
    WHERE e.deleted_at IS NULL
      AND e.review_status = 'approved'
      AND r.decision = 'approved'
      AND nullif(trim(r.public_map_summary), '') IS NOT NULL
      AND r.public_map_summary IS DISTINCT FROM 'Fictional test report'
      AND NOT EXISTS (
        SELECT 1 FROM entry_person_consent c WHERE c.field_entry_id = e.field_entry_id
          AND (NOT c.consent_recorded OR c.withdrawn_at IS NOT NULL)
      )
      AND NOT EXISTS (
        SELECT 1 FROM entry_photo ph
        WHERE ph.field_entry_id = e.field_entry_id
          AND NOT EXISTS (
            SELECT 1 FROM entry_person_consent c
            WHERE c.field_entry_id = e.field_entry_id AND c.photo_id = ph.photo_id
              AND c.consent_recorded AND c.withdrawn_at IS NULL
          )
      )
    ORDER BY e.entry_date DESC, e.field_entry_id DESC
    LIMIT 10
  `);
  return rows;
}
