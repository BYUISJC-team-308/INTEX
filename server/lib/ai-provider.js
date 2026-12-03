import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime';
import { sanitizeInquiryForAi } from './ai-inquiry-input.js';
import { prepareReplyDraft, prepareTriageProposal } from './ai-inquiry-proposals.js';
import { ORG_SHORT_NAME } from './org-brand.js';

export const DEFAULT_BEDROCK_MODEL_ID = 'mistral.mistral-large-2402-v1:0';
const ID = /^[A-Za-z0-9_-]{1,128}$/;

export class AiProviderError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'AiProviderError';
    this.code = code;
  }
}

function classifyProviderError(error) {
  if (error instanceof AiProviderError) return error;
  if (error?.name === 'AbortError' || error?.name === 'TimeoutError') {
    return new AiProviderError('ai_timeout', 'AI provider timed out');
  }
  const status = error?.$metadata?.httpStatusCode ?? error?.statusCode;
  if (status === 429 || error?.name === 'ThrottlingException') {
    return new AiProviderError('ai_rate_limited', 'AI provider is rate limited');
  }
  return new AiProviderError('ai_unavailable', 'AI suggestion unavailable');
}

function parseJsonObject(text) {
  if (typeof text !== 'string' || !text.trim()) {
    throw new AiProviderError('ai_invalid_response', 'Empty AI response');
  }
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  const candidate = start >= 0 && end > start ? trimmed.slice(start, end + 1) : trimmed;
  try {
    const parsed = JSON.parse(candidate);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Not a JSON object');
    }
    return parsed;
  } catch {
    // Some models emit raw newlines inside JSON string values. Normalize them and retry.
    try {
      const normalized = candidate.replace(/\r?\n/g, '\\n');
      const parsed = JSON.parse(normalized);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
    } catch {
      // Fall back to extracting "text" field if the model included unescaped quotes in a reply/draft.
      const textMatch = candidate.match(/"text"\s*:\s*"([\s\S]*)"\s*(?:,|\})/);
      if (textMatch) {
        return { text: textMatch[1].replace(/\\n/g, '\n').replace(/\\"/g, '"') };
      }
    }
    throw new AiProviderError('ai_invalid_response', 'AI response was not valid JSON');
  }
}

export function createBedrockAiProvider({
  region = 'us-west-2',
  modelId = DEFAULT_BEDROCK_MODEL_ID,
  client,
  timeoutMs = 8000,
} = {}) {
  if (typeof region !== 'string' || !/^[a-z]{2}-[a-z]+-\d$/u.test(region)) {
    throw new TypeError('A valid AWS region is required for Bedrock');
  }
  if (typeof modelId !== 'string' || !modelId.trim()) {
    throw new TypeError('A Bedrock modelId is required');
  }
  const bedrock = client ?? new BedrockRuntimeClient({ region });
  return {
    modelId,
    async complete({ system, user }) {
      try {
        const command = new ConverseCommand({
          modelId,
          system: [{ text: system }],
          messages: [{ role: 'user', content: [{ text: user }] }],
          inferenceConfig: { maxTokens: 700, temperature: 0.2 },
        });
        const response = await bedrock.send(command, { abortSignal: AbortSignal.timeout(timeoutMs) });
        const text = response?.output?.message?.content?.find((item) => typeof item?.text === 'string')?.text ?? '';
        return parseJsonObject(text);
      } catch (error) {
        throw classifyProviderError(error);
      }
    },
  };
}

function cleanSnippet(value, max = 280) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/giu, '[redacted-email]')
    .replace(/\b(?:https?:\/\/|www\.)\S+/giu, '[redacted-url]')
    .replace(/\b\d{3}[-. ]?\d{3}[-. ]?\d{4}\b/g, '[redacted-phone]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

/**
 * S13 + C5 boundary: allows only approved, consented field/story entries with no
 * personal beneficiary data or withdrawn media. Pending/rejected entries are excluded.
 */
export function sanitizeNewsletterSources(entries) {
  if (!Array.isArray(entries)) throw new TypeError('Approved entries array is required');
  const approved = entries
    .filter((entry) => entry && entry.status === 'approved'
      && entry.photoConsent !== 'withdrawn'
      && entry.guardianConsent !== false
      && typeof entry.id === 'string' && ID.test(entry.id))
    .map((entry) => Object.freeze({
      id: entry.id,
      title: cleanSnippet(entry.title ?? 'Approved field update', 120),
      pillar: typeof entry.pillar === 'string' ? cleanSnippet(entry.pillar, 60) : 'General',
      summary: cleanSnippet(entry.summary ?? '', 300),
      metricLabel: entry.metricLabel ? cleanSnippet(entry.metricLabel, 60) : null,
      metricValue: Number.isFinite(Number(entry.metricValue)) ? Number(entry.metricValue) : null,
      sourceUrl: typeof entry.sourceUrl === 'string' && entry.sourceUrl.startsWith('/')
        ? entry.sourceUrl : `/work#${entry.id}`,
    }));
  if (approved.length === 0) {
    throw new TypeError('At least one approved, consented entry is required for a donor update');
  }
  return Object.freeze(approved);
}

export function prepareNewsletterDraft(sources, response, { id, revision } = {}) {
  if (!ID.test(id ?? '') || !Number.isSafeInteger(revision) || revision < 1) {
    throw new TypeError('A valid draft id and positive revision are required');
  }
  const byId = new Map(sources.map((item) => [item.id, item]));
  if (!response || typeof response !== 'object' || Array.isArray(response)
    || typeof response.text !== 'string' || !response.text.trim()
    || response.text.length > 8000 || response.text.includes('\0')) {
    throw new TypeError('A bounded newsletter draft text is required');
  }
  const citedIds = Array.isArray(response.sourceIds) ? [...new Set(response.sourceIds)] : [];
  const sourceLinks = citedIds
    .filter((sourceId) => byId.has(sourceId))
    .map((sourceId) => {
      const item = byId.get(sourceId);
      return Object.freeze({ id: item.id, title: item.title, sourceUrl: item.sourceUrl });
    });
  if (sourceLinks.length === 0) {
    throw new TypeError('Every AI donor update draft must cite at least one approved source entry');
  }
  return Object.freeze({
    id,
    revision,
    kind: 'public_content',
    source: 'ai',
    status: 'pending_review',
    text: response.text.trim(),
    sourceLinks: Object.freeze(sourceLinks),
  });
}

export function createAiService({ provider } = {}) {
  if (!provider || typeof provider.complete !== 'function') {
    throw new TypeError('An AI provider with complete({ system, user }) is required');
  }
  const modelId = typeof provider.modelId === 'string' && provider.modelId.trim()
    ? provider.modelId : 'custom-provider';

  return {
    modelId,
    async suggestTriage(record) {
      const sanitized = sanitizeInquiryForAi(record);
      const raw = await provider.complete({
        system: [
          `Classify ${ORG_SHORT_NAME} supporter inquiries from privacy-safe category labels only.`,
          'Respond ONLY with a single raw JSON object (no markdown, no explanation) with these exact keys and allowed values:',
          '{"type":"donor"|"funder"|"university"|"business"|"volunteer/mentor"|"other",',
          '"pillars":("Education"|"Basic Human Needs"|"Job Creation")[],',
          '"valueHint":"amount-stated"|"in-kind"|"interest"|"not-applicable"|"unknown",',
          '"spam":boolean,',
          '"ownerQueue":"fundraising"|"partnerships"|"field"|"general"|"spam-review"}.',
          'Rules: donor/funder->fundraising, university/business->partnerships, volunteer/mentor->field, spam->spam-review, other->general.',
        ].join(' '),
        user: JSON.stringify(sanitized),
      });
      try {
        return {
          modelId,
          inputSchema: sanitized.schema,
          proposal: prepareTriageProposal(record, raw),
        };
      } catch {
        throw new AiProviderError('ai_invalid_response', 'AI triage response did not match allowed labels');
      }
    },
    async draftInquiryReply(record, { id, revision }) {
      const sanitized = sanitizeInquiryForAi(record);
      const raw = await provider.complete({
        system: [
          `Draft a polite, concise, non-committal ${ORG_SHORT_NAME} staff reply from privacy-safe category labels only.`,
          'Do not include any URLs, websites, or email addresses. Keep text concise and plain.',
          'Respond ONLY with a single raw JSON object (no markdown, no explanation): {"text":"..."}.',
        ].join(' '),
        user: JSON.stringify(sanitized),
      });
      const cleanedText = typeof raw?.text === 'string'
        ? raw.text
            .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/giu, 'our team')
            .replace(/\b(?:https?:\/\/|www\.)\S+/giu, '')
            .replace(/\s+\n/g, '\n')
            .trim()
            .slice(0, 2000)
        : raw?.text;
      try {
        return {
          modelId,
          inputSchema: sanitized.schema,
          draft: prepareReplyDraft(record, { ...raw, text: cleanedText }, { id, revision }),
        };
      } catch {
        throw new AiProviderError('ai_invalid_response', 'AI reply draft failed safety validation');
      }
    },
    async draftNewsletter(entries, { id, revision, periodLabel = 'Recent approved updates' }) {
      const sources = sanitizeNewsletterSources(entries);
      const raw = await provider.complete({
        system: [
          `Draft a short ${ORG_SHORT_NAME} donor update using ONLY the provided approved entries.`,
          'Cite every entry used by including its id in sourceIds.',
          'Respond ONLY with a single raw JSON object (no markdown, no explanation): {"text":"...","sourceIds":["..."]}.',
        ].join(' '),
        user: JSON.stringify({ periodLabel: cleanSnippet(periodLabel, 80), approvedEntries: sources }),
      });
      try {
        return {
          modelId,
          sources,
          draft: prepareNewsletterDraft(sources, raw, { id, revision }),
        };
      } catch {
        throw new AiProviderError('ai_invalid_response', 'AI donor update failed source citation validation');
      }
    },
  };
}
