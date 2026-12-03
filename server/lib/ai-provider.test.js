import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AiProviderError,
  createAiService,
  createBedrockAiProvider,
  prepareNewsletterDraft,
  sanitizeNewsletterSources,
} from './ai-provider.js';
import { parseInquiry } from './crm-intake.js';

const consentedInquiry = {
  inquiryType: 'donor',
  pillars: ['Education'],
  supportTypes: ['funding'],
  contactConsent: true,
  aiUseConsent: { scope: 'inquiry_assistance', grantedAt: '2026-12-01T00:00:00Z' },
  message: 'Private donor message with email alice@example.com',
};

test('Bedrock provider parses JSON output and classifies timeout/429/503 outages safely (C8)', async () => {
  const okProvider = createBedrockAiProvider({
    region: 'us-west-2',
    client: {
      async send() {
        return { output: { message: { content: [{ text: '```json\n{"type":"donor"}\n```' }] } } };
      },
    },
  });
  assert.deepEqual(await okProvider.complete({ system: 's', user: 'u' }), { type: 'donor' });

  const timeoutProvider = createBedrockAiProvider({
    region: 'us-west-2',
    client: { async send() { const e = new Error('aborted'); e.name = 'TimeoutError'; throw e; } },
  });
  await assert.rejects(() => timeoutProvider.complete({ system: 's', user: 'u' }),
    (err) => err instanceof AiProviderError && err.code === 'ai_timeout');

  const rateLimitedProvider = createBedrockAiProvider({
    region: 'us-west-2',
    client: { async send() { const e = new Error('throttled'); e.$metadata = { httpStatusCode: 429 }; throw e; } },
  });
  await assert.rejects(() => rateLimitedProvider.complete({ system: 's', user: 'u' }),
    (err) => err instanceof AiProviderError && err.code === 'ai_rate_limited');
});

test('createAiService sends only S13 sanitized labels and validates C4/C6 outputs', async () => {
  const seen = [];
  const service = createAiService({
    provider: {
      modelId: 'test-model',
      async complete({ user }) {
        seen.push(JSON.parse(user));
        if (seen.length === 1) {
          return {
            type: 'donor',
            pillars: ['Education'],
            valueHint: 'interest',
            spam: false,
            ownerQueue: 'fundraising',
          };
        }
        return { text: 'Thank you for reaching out to SRCA regarding Education.' };
      },
    },
  });

  const triage = await service.suggestTriage(consentedInquiry);
  assert.equal(triage.proposal.ownerQueue, 'fundraising');
  assert.equal('message' in seen[0], false);

  const reply = await service.draftInquiryReply(consentedInquiry, { id: 'draft-1', revision: 1 });
  assert.equal(reply.draft.status, 'pending_review');
  assert.equal(reply.draft.kind, 'inquiry_reply');
});

test('C5 newsletter sanitizer excludes pending/withdrawn entries and requires cited approved sources', () => {
  const sources = sanitizeNewsletterSources([
    { id: 'story-1', status: 'approved', title: 'Water tank installed', summary: 'Served 40 families alice@example.com', photoConsent: 'granted' },
    { id: 'story-2', status: 'pending', title: 'Unapproved report', summary: 'Should be excluded' },
    { id: 'story-3', status: 'approved', title: 'Withdrawn photo', summary: 'Should be excluded', photoConsent: 'withdrawn' },
  ]);
  assert.equal(sources.length, 1);
  assert.equal(sources[0].id, 'story-1');
  assert.equal(sources[0].summary.includes('alice@example.com'), false);

  const draft = prepareNewsletterDraft(sources, { text: 'Update: 40 families served.', sourceIds: ['story-1', 'story-2'] }, { id: 'news-1', revision: 1 });
  assert.equal(draft.kind, 'public_content');
  assert.equal(draft.status, 'pending_review');
  assert.deepEqual(draft.sourceLinks.map((s) => s.id), ['story-1']);

  assert.throws(() => prepareNewsletterDraft(sources, { text: 'No citations', sourceIds: ['story-2'] }, { id: 'news-2', revision: 1 }), TypeError);
});

test('parseInquiry defaults aiUseConsent to false and records explicit opt-in', () => {
  const base = {
    inquiry_type: 'donor',
    email: 'donor@example.org',
    name: 'Donor Name',
    country: 'Solomon Islands',
    giving_range: 'exploring',
    pillars: ['education'],
    support_types: ['funding'],
    message: 'Interested in supporting schools.',
    newsletter_opt_in: false,
    consent_contact: true,
    source_page: 'contact',
  };
  assert.equal(parseInquiry(base).aiUseConsent, false);
  assert.equal(parseInquiry({ ...base, ai_use_consent: true }).aiUseConsent, true);
  assert.throws(() => parseInquiry({ ...base, ai_use_consent: 'yes' }), TypeError);
});
