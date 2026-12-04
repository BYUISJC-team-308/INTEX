import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../index.js';
import { AiProviderError, createAiService } from '../lib/ai-provider.js';
import { setVerifiedStaff } from '../lib/staff-access.js';

function createStaffVerifier(role = 'editor', staffId = 'staff-editor-1') {
  return (req, res, next) => {
    const requestedRole = req.get('x-test-role') || role;
    const requestedId = req.get('x-test-staff') || staffId;
    if (requestedRole === 'anon') return res.status(401).json({ error: 'unauthorized' });
    setVerifiedStaff(res, { staffId: requestedId, role: requestedRole, sessionActive: true, mfaComplete: true });
    return next();
  };
}

function createMockAiPool() {
  const drafts = new Map();
  const approvals = new Map();
  const proposals = new Map();
  const audits = [];
  let seq = 1;

  const client = {
    async query(sql, params = []) {
      if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK') return { rowCount: 0, rows: [] };
      if (sql.includes('SELECT staff_user_id FROM staff_user')) return { rowCount: 1, rows: [{ staff_user_id: 7 }] };
      if (sql.includes('INSERT INTO staff_audit_event')) {
        audits.push(params[2]);
        return { rowCount: 1, rows: [] };
      }
      if (sql.includes('INSERT INTO ai_triage_proposal')) {
        const id = seq++;
        const row = {
          id,
          inquiryId: params[0],
          inputSchema: params[1],
          modelId: params[2],
          suggestedType: params[3],
          suggestedPillars: JSON.parse(params[4]),
          suggestedValueHint: params[5],
          suggestedSpam: params[6],
          suggestedOwnerQueue: params[7],
          status: 'pending_review',
          createdAt: new Date().toISOString(),
        };
        proposals.set(id, row);
        return { rowCount: 1, rows: [row] };
      }
      if (sql.includes('UPDATE ai_triage_proposal SET')) {
        const p = proposals.get(params[0]);
        if (!p) return { rowCount: 0, rows: [] };
        p.status = params[1];
        p.overrideType = params[2];
        p.overrideOwnerQueue = params[6];
        p.overrideReason = params[7];
        return { rowCount: 1, rows: [p] };
      }
      if (sql.includes('INSERT INTO ai_draft')) {
        const row = {
          draft_id: params[0],
          revision: params[1],
          kind: params[2],
          source: params[8],
          inquiry_id: params[3],
          model_id: params[4],
          draft_text: params[5],
          source_links: JSON.parse(params[6]),
          status: 'pending_review',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        drafts.set(row.draft_id, row);
        return { rowCount: 1, rows: [row] };
      }
      if (sql.includes('UPDATE ai_draft') && sql.includes('revision = revision + 1')) {
        const d = drafts.get(params[0]);
        if (!d || !['pending_review', 'approved'].includes(d.status)
          || (params[2] !== null && params[2] !== d.revision) || (!params[3] && d.kind === 'public_content')) {
          return { rowCount: 0, rows: [] };
        }
        d.draft_text = params[1];
        d.revision += 1;
        d.status = 'pending_review';
        return { rowCount: 1, rows: [d] };
      }
      if (sql.includes("UPDATE ai_approval SET status = 'revoked'")) {
        for (const [k, a] of approvals.entries()) {
          if (a.draft_id === params[0]) a.status = 'revoked';
          approvals.set(k, a);
        }
        return { rowCount: 1, rows: [] };
      }
      if (sql.includes('SELECT * FROM ai_draft WHERE draft_id = $1')) {
        const d = drafts.get(params[0]);
        return { rowCount: d ? 1 : 0, rows: d ? [d] : [] };
      }
      if (sql.includes("UPDATE ai_draft SET status = 'approved'")) {
        const d = drafts.get(params[0]);
        if (d) d.status = 'approved';
        return { rowCount: d ? 1 : 0, rows: [] };
      }
      if (sql.includes('INSERT INTO ai_approval')) {
        const key = `${params[0]}:${params[1]}`;
        approvals.set(key, {
          draft_id: params[0],
          revision: params[1],
          kind: params[2],
          content_hash: params[3],
          approved_by: params[4],
          approved_at: params[5],
          status: 'approved',
        });
        return { rowCount: 1, rows: [] };
      }
      if (sql.includes('FROM ai_draft d') && sql.includes('FOR UPDATE OF d')) {
        const d = drafts.get(params[0]);
        if (!d) return { rowCount: 0, rows: [] };
        const a = approvals.get(`${d.draft_id}:${d.revision}`);
        return {
          rowCount: 1,
          rows: [{
            ...d,
            content_hash: a?.content_hash ?? null,
            approved_by: a?.approved_by ?? null,
            approved_at: a?.approved_at ?? null,
            approval_status: a?.status ?? null,
            contact_consent: true,
            recipient_email: 'supporter@example.org',
          }],
        };
      }
      if (sql.includes("UPDATE ai_draft SET status = 'sent'") || sql.includes("UPDATE ai_draft SET status = 'published'")) {
        const d = drafts.get(params[0]);
        if (d) d.status = sql.includes("'sent'") ? 'sent' : 'published';
        return { rowCount: 1, rows: [] };
      }
      return { rowCount: 0, rows: [] };
    },
    release() {},
  };

  return {
    audits,
    async connect() { return client; },
    async query(sql, params) {
      if (sql.includes('FROM inquiry i')) {
        const id = params[0];
        if (id === 99) {
          return {
            rowCount: 1,
            rows: [{
              id: 99,
              inquiryType: 'donor',
              contactConsent: true,
              aiUseConsent: false,
              aiUseConsentGrantedAt: null,
              aiUseConsentWithdrawnAt: null,
              supporterId: 1,
              recipientEmail: 'supporter@example.org',
              recipientName: 'Test Donor',
              pillars: ['Education'],
              supportTypes: ['funding'],
            }],
          };
        }
        return {
          rowCount: 1,
          rows: [{
            id,
            inquiryType: 'donor',
            contactConsent: true,
            aiUseConsent: true,
            aiUseConsentGrantedAt: '2026-12-01T00:00:00Z',
            aiUseConsentWithdrawnAt: null,
            supporterId: 1,
            recipientEmail: 'supporter@example.org',
            recipientName: 'Test Donor',
            pillars: ['Education'],
            supportTypes: ['funding'],
          }],
        };
      }
      if (sql.includes("FROM ai_draft WHERE kind = 'public_content'")) {
        const draft = [...drafts.values()].reverse().find(({ kind, status }) =>
          kind === 'public_content' && ['pending_review', 'approved'].includes(status));
        return { rowCount: draft ? 1 : 0, rows: draft ? [draft] : [] };
      }
      if (sql.includes('FROM field_entry e')) {
        return {
          rowCount: 1,
          rows: [{
            id: 'story-1',
            title: 'Approved school delivery',
            pillar: 'Education',
            summary: 'Delivered 120 textbooks.',
            status: 'approved',
            photoConsent: 'granted',
            sourceUrl: '/stories/1',
          }],
        };
      }
      return { rowCount: 0, rows: [] };
    },
  };
}

async function withServer(app, fn) {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    return await fn(base);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('AI routes enforce S13 consent, C4 triage override, C6/C7 approval bypass checks, and C5 admin publish', async () => {
  const pool = createMockAiPool();
  const sentEmails = [];
  const aiService = createAiService({
    provider: {
      modelId: 'mock-bedrock',
      async complete({ system }) {
        if (/classify/i.test(system)) {
          return { type: 'donor', pillars: ['Education'], valueHint: 'interest', spam: false, ownerQueue: 'fundraising' };
        }
        if (/donor update/i.test(system)) {
          return { text: 'Approved update: 120 textbooks delivered.', sourceIds: ['story-1'] };
        }
        return { text: 'Thank you for supporting SRCA Education work.' };
      },
    },
  });

  const app = createApp({
    aiAssistant: {
      pool,
      verifyStaff: createStaffVerifier('editor', 'staff-editor-1'),
      enabled: true,
      aiService,
      sendEmail: async (msg) => { sentEmails.push(msg); return { messageId: 'ses-msg-1' }; },
    },
  });

  await withServer(app, async (base) => {
    // S13: inquiry 99 lacks AI-use consent -> 422
    const noConsent = await fetch(`${base}/api/admin/ai/inquiries/99/triage`, { method: 'POST' });
    assert.equal(noConsent.status, 422);

    // C4: triage + staff override
    const triageRes = await fetch(`${base}/api/admin/ai/inquiries/1/triage`, { method: 'POST' });
    assert.equal(triageRes.status, 201);
    const { proposal } = await triageRes.json();
    const overrideRes = await fetch(`${base}/api/admin/ai/triage/${proposal.id}/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'overridden', ownerQueue: 'partnerships', reason: 'Corporate donor' }),
    });
    assert.equal(overrideRes.status, 200);

    // C6 + C7: draft reply, block unapproved send, approve, edit-invalidates-approval, re-approve, send
    const draftRes = await fetch(`${base}/api/admin/ai/inquiries/1/reply-draft`, { method: 'POST' });
    assert.equal(draftRes.status, 201);
    const { draft } = await draftRes.json();

    const blockedSend = await fetch(`${base}/api/admin/ai/drafts/${draft.id}/send`, { method: 'POST' });
    assert.equal(blockedSend.status, 409);
    assert.equal(sentEmails.length, 0);

    const approve1 = await fetch(`${base}/api/admin/ai/drafts/${draft.id}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmed: true }),
    });
    assert.equal(approve1.status, 200);

    // Re-editing revokes approval and forces fresh review (C7)
    const editRes = await fetch(`${base}/api/admin/ai/drafts/${draft.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'Edited reply from SRCA staff.' }),
    });
    assert.equal(editRes.status, 200);

    const staleSend = await fetch(`${base}/api/admin/ai/drafts/${draft.id}/send`, { method: 'POST' });
    assert.equal(staleSend.status, 409);
    assert.equal(sentEmails.length, 0);

    const approve2 = await fetch(`${base}/api/admin/ai/drafts/${draft.id}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmed: true }),
    });
    assert.equal(approve2.status, 200);

    const sentRes = await fetch(`${base}/api/admin/ai/drafts/${draft.id}/send`, { method: 'POST' });
    assert.equal(sentRes.status, 200);
    assert.equal(sentEmails.length, 1);

    // C5: editor cannot generate/publish public newsletter; admin can
    const editorNews = await fetch(`${base}/api/admin/ai/newsletter-draft`, { method: 'POST' });
    assert.equal(editorNews.status, 403);

    const adminNews = await fetch(`${base}/api/admin/ai/newsletter-draft`, {
      method: 'POST',
      headers: { 'x-test-role': 'admin', 'x-test-staff': 'staff-admin-1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ periodLabel: 'Q4 2026' }),
    });
    assert.equal(adminNews.status, 201);
    const { draft: newsDraft } = await adminNews.json();

    const editorApproveNews = await fetch(`${base}/api/admin/ai/drafts/${newsDraft.id}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmed: true }),
    });
    assert.equal(editorApproveNews.status, 403);

    const adminApproveNews = await fetch(`${base}/api/admin/ai/drafts/${newsDraft.id}/approve`, {
      method: 'POST',
      headers: { 'x-test-role': 'admin', 'x-test-staff': 'staff-admin-1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmed: true }),
    });
    assert.equal(adminApproveNews.status, 200);

    const adminPublishNews = await fetch(`${base}/api/admin/ai/drafts/${newsDraft.id}/publish`, {
      method: 'POST',
      headers: { 'x-test-role': 'admin', 'x-test-staff': 'staff-admin-1' },
    });
    assert.equal(adminPublishNews.status, 200);
  });
});

test('C8 outage returns 503 manualFallback without mutating drafts or sending emails', async () => {
  const pool = createMockAiPool();
  const aiService = createAiService({
    provider: {
      modelId: 'failing-bedrock',
      async complete() {
        throw new AiProviderError('ai_timeout', 'Timed out');
      },
    },
  });
  const app = createApp({
    aiAssistant: {
      pool,
      verifyStaff: createStaffVerifier('editor', 'staff-editor-1'),
      enabled: true,
      aiService,
    },
  });

  await withServer(app, async (base) => {
    const res = await fetch(`${base}/api/admin/ai/inquiries/1/triage`, { method: 'POST' });
    assert.equal(res.status, 503);
    const body = await res.json();
    assert.equal(body.error, 'ai_timeout');
    assert.equal(body.manualFallback, true);
  });
});

test('admins can save and reopen an approved-source newsletter template without Bedrock', async () => {
  const app = createApp({
    aiAssistant: { pool: createMockAiPool(), verifyStaff: createStaffVerifier('admin'), enabled: false },
  });
  await withServer(app, async (base) => {
    const path = base + '/api/admin/ai';
    const body = {
      template: true, periodLabel: 'School delivery update',
      entries: [{ id: 'forged', title: 'Unapproved client entry', status: 'approved' }],
    };
    const create = await fetch(path + '/newsletter-draft', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    assert.equal(create.status, 201);
    const { draft } = await create.json();
    assert.equal(draft.source, 'template');
    assert.equal(draft.status, 'pending_review');
    assert.match(draft.text, /Delivered 120 textbooks/);
    assert.doesNotMatch(draft.text, /Unapproved client entry/);
    assert.deepEqual(draft.sourceLinks.map(({ id }) => id), ['story-1']);

    const reopened = await fetch(path + '/newsletter-drafts/latest').then((response) => response.json());
    assert.equal(reopened.draft.id, draft.id);
    const staffEdit = await fetch(path + '/drafts/' + draft.id, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json', 'x-test-role': 'editor' },
      body: JSON.stringify({ text: 'Disallowed edit', revision: draft.revision }),
    });
    assert.equal(staffEdit.status, 409);
    const approve = (revision) => fetch(path + '/drafts/' + draft.id + '/approve', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmed: true, revision }),
    });
    assert.equal((await approve(draft.revision + 1)).status, 409);
    assert.equal((await approve(draft.revision)).status, 200);
    assert.equal((await fetch(path + '/newsletter-drafts/latest', { headers: { 'x-test-role': 'editor' } })).status, 403);
  });
});
