import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { identifier } from '../lib/crm-contacts.js';
import { requireStaffRoles } from '../lib/staff-access.js';
import { AiProviderError, prepareNewsletterDraft, sanitizeNewsletterSources } from '../lib/ai-provider.js';
import {
  approveAiDraft,
  latestNewsletterDraft,
  listApprovedNewsletterSources,
  listInquiryAiState,
  loadInquiryForAi,
  releaseAndSendInquiryReply,
  releaseNewsletterDraft,
  reviewTriageProposal,
  saveAiDraft,
  saveTriageProposal,
  updateAiDraftText,
} from '../lib/ai-store.js';

const DRAFT_ID = /^[A-Za-z0-9_-]{1,128}$/;

export function createAiRouter(pool, verifyStaff, { aiService = null, sendEmail = null, enabled = false } = {}) {
  const router = Router();
  const read = requireStaffRoles('admin', 'editor', 'viewer');
  const edit = requireStaffRoles('admin', 'editor');
  const adminOnly = requireStaffRoles('admin');

  router.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  router.use(verifyStaff);

  router.get('/status', read, (_req, res) => {
    return res.json({
      enabled: Boolean(enabled),
      providerConfigured: Boolean(aiService),
      modelId: aiService?.modelId ?? null,
    });
  });

  router.get('/inquiries/:inquiryId', read, async (req, res) => {
    const inquiryId = identifier(req.params.inquiryId);
    if (!inquiryId) return res.status(400).json({ error: 'invalid_inquiry' });
    const state = await listInquiryAiState(pool, inquiryId);
    return res.json(state);
  });

  router.post('/inquiries/:inquiryId/triage', edit, async (req, res) => {
    const inquiryId = identifier(req.params.inquiryId);
    if (!inquiryId) return res.status(400).json({ error: 'invalid_inquiry' });
    if (!enabled || !aiService) {
      return res.status(503).json({ error: 'ai_unavailable', manualFallback: true });
    }
    const record = await loadInquiryForAi(pool, inquiryId);
    if (!record) return res.status(404).json({ error: 'inquiry_not_found' });
    try {
      const result = await aiService.suggestTriage(record);
      const saved = await saveTriageProposal(pool, res, inquiryId, result);
      return res.status(201).json({ proposal: saved });
    } catch (error) {
      if (error instanceof AiProviderError) {
        return res.status(503).json({ error: error.code, manualFallback: true });
      }
      return res.status(422).json({ error: 'ai_consent_required' });
    }
  });

  router.post('/triage/:proposalId/review', edit, async (req, res) => {
    const proposalId = identifier(req.params.proposalId);
    if (!proposalId) return res.status(400).json({ error: 'invalid_proposal' });
    try {
      const updated = await reviewTriageProposal(pool, res, proposalId, req.body);
      return updated ? res.json({ proposal: updated }) : res.status(404).json({ error: 'proposal_not_found' });
    } catch {
      return res.status(400).json({ error: 'invalid_triage_review' });
    }
  });

  router.post('/inquiries/:inquiryId/reply-draft', edit, async (req, res) => {
    const inquiryId = identifier(req.params.inquiryId);
    if (!inquiryId) return res.status(400).json({ error: 'invalid_inquiry' });
    if (!enabled || !aiService) {
      return res.status(503).json({ error: 'ai_unavailable', manualFallback: true });
    }
    const record = await loadInquiryForAi(pool, inquiryId);
    if (!record) return res.status(404).json({ error: 'inquiry_not_found' });
    try {
      const id = `reply-${inquiryId}-${randomUUID().slice(0, 8)}`;
      const result = await aiService.draftInquiryReply(record, { id, revision: 1 });
      const saved = await saveAiDraft(pool, res, { draft: result.draft, modelId: result.modelId, inquiryId });
      return res.status(201).json({ draft: saved });
    } catch (error) {
      if (error instanceof AiProviderError) {
        return res.status(503).json({ error: error.code, manualFallback: true });
      }
      return res.status(422).json({ error: 'ai_consent_required' });
    }
  });

  router.get('/newsletter-drafts/latest', adminOnly, async (_req, res) => {
    return res.json({ draft: await latestNewsletterDraft(pool) });
  });

  router.post('/newsletter-draft', adminOnly, async (req, res) => {
    const template = req.body?.template === true;
    if (!template && (!enabled || !aiService)) {
      return res.status(503).json({ error: 'ai_unavailable', manualFallback: true });
    }
    const periodLabel = typeof req.body?.periodLabel === 'string' && req.body.periodLabel.trim()
      ? req.body.periodLabel.trim() : 'Recent approved updates';
    if (periodLabel.length > 80 || periodLabel.includes('\0')) {
      return res.status(400).json({ error: 'invalid_period_label' });
    }
    const entries = await listApprovedNewsletterSources(pool);
    if (!entries.length) return res.status(422).json({ error: 'approved_sources_required' });
    const id = `newsletter-${randomUUID().slice(0, 8)}`;
    try {
      let result;
      if (template) {
        const sources = sanitizeNewsletterSources(entries);
        const text = [periodLabel, ...sources.map(({ pillar, summary }) => '• ' + pillar + ' — ' + summary)].join('\n\n');
        const draft = prepareNewsletterDraft(sources, { text, sourceIds: sources.map(({ id }) => id) }, { id, revision: 1 });
        result = { draft: { ...draft, source: 'template' }, modelId: 'approved-source-template' };
      } else {
        result = await aiService.draftNewsletter(entries, { id, revision: 1, periodLabel });
      }
      const saved = await saveAiDraft(pool, res, { draft: result.draft, modelId: result.modelId, inquiryId: null });
      return res.status(201).json({ draft: saved });
    } catch (error) {
      if (error instanceof AiProviderError) {
        return res.status(503).json({ error: error.code, manualFallback: true });
      }
      if (error instanceof TypeError) return res.status(422).json({ error: 'approved_sources_required' });
      throw error;
    }
  });

  router.patch('/drafts/:draftId', edit, async (req, res) => {
    const { draftId } = req.params;
    if (!DRAFT_ID.test(draftId ?? '')) return res.status(400).json({ error: 'invalid_draft' });
    try {
      const revision = req.body?.revision === undefined ? null : identifier(req.body.revision);
      if (req.body?.revision !== undefined && !revision) return res.status(400).json({ error: 'invalid_draft_revision' });
      const updated = await updateAiDraftText(pool, res, draftId, req.body?.text, revision);
      return updated ? res.json({ draft: updated }) : revision
        ? res.status(409).json({ error: 'draft_revision_changed' })
        : res.status(404).json({ error: 'draft_not_found' });
    } catch {
      return res.status(400).json({ error: 'invalid_draft_text' });
    }
  });

  router.post('/drafts/:draftId/approve', edit, async (req, res) => {
    const { draftId } = req.params;
    if (!DRAFT_ID.test(draftId ?? '')) return res.status(400).json({ error: 'invalid_draft' });
    try {
      const revision = req.body?.revision === undefined ? null : identifier(req.body.revision);
      if (req.body?.revision !== undefined && !revision) return res.status(400).json({ error: 'invalid_draft_revision' });
      const result = await approveAiDraft(pool, res, draftId, { confirmed: req.body?.confirmed, revision });
      return result ? res.json(result) : res.status(404).json({ error: 'draft_not_found' });
    } catch (error) {
      if (error.message.includes('authorized staff reviewer')) {
        return res.status(403).json({ error: 'forbidden' });
      }
      return res.status(409).json({ error: error.message === 'draft_revision_changed' ? error.message : 'approval_rejected' });
    }
  });

  router.post('/drafts/:draftId/send', edit, async (req, res) => {
    const { draftId } = req.params;
    if (!DRAFT_ID.test(draftId ?? '')) return res.status(400).json({ error: 'invalid_draft' });
    try {
      const result = await releaseAndSendInquiryReply(pool, res, draftId, { sendEmail });
      return result ? res.json(result) : res.status(404).json({ error: 'draft_not_found' });
    } catch (error) {
      if (error.message.includes('authorized staff reviewer')) {
        return res.status(403).json({ error: 'forbidden' });
      }
      if (error.message.includes('Email transport is not configured')) {
        return res.status(503).json({ error: 'email_transport_unavailable' });
      }
      return res.status(409).json({ error: 'approval_required' });
    }
  });

  router.post('/drafts/:draftId/publish', adminOnly, async (req, res) => {
    const { draftId } = req.params;
    if (!DRAFT_ID.test(draftId ?? '')) return res.status(400).json({ error: 'invalid_draft' });
    try {
      const revision = req.body?.revision === undefined ? null : identifier(req.body.revision);
      if (req.body?.revision !== undefined && !revision) return res.status(400).json({ error: 'invalid_draft_revision' });
      const result = await releaseNewsletterDraft(pool, res, draftId, revision);
      return result ? res.json(result) : res.status(404).json({ error: 'draft_not_found' });
    } catch (error) {
      if (error.message.includes('authorized staff reviewer')) {
        return res.status(403).json({ error: 'forbidden' });
      }
      return res.status(409).json({ error: error.message === 'draft_revision_changed' ? error.message : 'approval_required' });
    }
  });

  return router;
}
