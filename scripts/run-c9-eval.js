#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { scoreInquiryPredictions, validateEvaluationCases } from '../server/lib/ai-evaluation.js';
import { createBedrockAiProvider } from '../server/lib/ai-provider.js';

const mode = process.argv.includes('--bedrock') ? 'bedrock' : 'baseline';
const modelId = process.env.AI_BEDROCK_MODEL_ID || 'mistral.ministral-3-8b-instruct';

function baselinePredict(item) {
  const m = item.message.toLowerCase();
  const spam = /\b(seo|backlinks|crypto|forex|win a free|lottery|click here)\b/.test(m);
  let type = 'other';
  if (/\b(university|capstone|student|semester|course|faculty)\b/.test(m)) type = 'university';
  else if (/\b(grant|foundation|funder|rfp|institutional)\b/.test(m)) type = 'funder';
  else if (/\b(company|corporate|business|sponsor|csr|matching gift)\b/.test(m)) type = 'business';
  else if (/\b(volunteer|mentor|teach|coach|skill|intern)\b/.test(m)) type = 'volunteer/mentor';
  else if (/\b(donate|donation|donor|give|gift|\$\d+)\b/.test(m)) type = 'donor';

  const pillars = [];
  if (/\b(school|student|education|literacy|book|teacher|scholarship|classroom)\b/.test(m)) pillars.push('Education');
  if (/\b(water|food|clinic|health|housing|shelter|sanitation|hygiene)\b/.test(m)) pillars.push('Basic Human Needs');
  if (/\b(job|business|livelihood|training|apprentice|trade|craft|microenterprise)\b/.test(m)) pillars.push('Job Creation');

  let valueHint = 'interest';
  if (spam) valueHint = 'not-applicable';
  else if (/\$\s?\d+/.test(item.message)) valueHint = 'amount-stated';
  else if (/\b(donate equipment|in-kind|laptops|supplies|books|tools)\b/.test(m)) valueHint = 'in-kind';
  else if (/\b(question|hours|address|unsubscribe|media|press)\b/.test(m)) valueHint = 'not-applicable';

  let ownerQueue = 'general';
  if (spam) ownerQueue = 'spam-review';
  else if (type === 'donor' || type === 'funder') ownerQueue = 'fundraising';
  else if (type === 'university' || type === 'business') ownerQueue = 'partnerships';
  else if (type === 'volunteer/mentor') ownerQueue = 'field';

  return { id: item.id, type, pillars, valueHint, spam, ownerQueue };
}

async function main() {
  const fixtureBytes = readFileSync(new URL('../docs/ai-evaluation/cases.json', import.meta.url));
  const cases = JSON.parse(fixtureBytes);
  validateEvaluationCases(cases);

  const predictions = [];
  if (mode === 'baseline') {
    for (const item of cases) predictions.push(baselinePredict(item));
  } else {
    const provider = createBedrockAiProvider({
      region: process.env.AWS_REGION || 'us-west-2',
      modelId,
    });
    const system = [
      'Classify each synthetic nonprofit inquiry for SRCA (Solomon Rise & Care Association).',
      'Respond ONLY with a single raw JSON object (no markdown, no explanation) with these exact keys:',
      '{"type":"donor"|"funder"|"university"|"business"|"volunteer/mentor"|"other",',
      '"pillars":("Education"|"Basic Human Needs"|"Job Creation")[],',
      '"valueHint":"amount-stated"|"in-kind"|"interest"|"not-applicable"|"unknown",',
      '"spam":boolean,',
      '"ownerQueue":"fundraising"|"partnerships"|"field"|"general"|"spam-review"}.',
      'Rules: donor/funder->fundraising, university/business->partnerships, volunteer/mentor->field, spam->spam-review, other->general.',
    ].join(' ');
    for (const item of cases) {
      const pred = await provider.complete({ system, user: item.message });
      predictions.push({ id: item.id, ...pred });
    }
  }

  const metrics = scoreInquiryPredictions(cases, predictions);
  const report = {
    evaluatedAt: new Date().toISOString(),
    mode,
    model: mode === 'bedrock' ? modelId : 'deterministic-baseline-v1',
    promptVersion: mode === 'bedrock' ? 'c9-v1' : 'baseline-v1',
    datasetSha256: createHash('sha256').update(fixtureBytes).digest('hex'),
    ...metrics,
  };
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
