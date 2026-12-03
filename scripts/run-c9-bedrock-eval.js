#!/usr/bin/env node
// Exploratory C9 benchmark: sends only hand-written synthetic fixture messages.
// This does not use the production S13 inquiry sanitizer or authorize live AI use.
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { scoreInquiryPredictions, validateEvaluationCases } from '../server/lib/ai-evaluation.js';

const outputPath = process.argv[2];
const limit = process.argv[3] ? Number(process.argv[3]) : 30;
const modelId = process.argv[4] || 'mistral.ministral-3-8b-instruct';
if (!outputPath || !Number.isInteger(limit) || limit < 1 || limit > 30) {
  console.error('Usage: node scripts/run-c9-bedrock-eval.js <predictions.json> [case-count: 1..30] [model-id]');
  process.exit(2);
}

const region = 'us-west-2';
const fixtureBytes = readFileSync(new URL('../docs/ai-evaluation/cases.json', import.meta.url));
const cases = JSON.parse(fixtureBytes);
validateEvaluationCases(cases);
const prompt = readFileSync(new URL('../docs/ai-evaluation/prompt-v1.txt', import.meta.url), 'utf8');
const metadata = {
  modelId,
  region,
  promptSha256: createHash('sha256').update(prompt).digest('hex'),
  datasetSha256: createHash('sha256').update(fixtureBytes).digest('hex'),
  requestedCases: limit,
  inputTokens: 0,
  outputTokens: 0,
  errors: [],
};
const predictions = [];

for (const item of cases.slice(0, limit)) {
  const request = {
    modelId,
    system: [{ text: prompt }],
    messages: [{ role: 'user', content: [{ text: item.message }] }],
    inferenceConfig: { maxTokens: 220, temperature: 0 },
  };
  const run = spawnSync('aws', ['bedrock-runtime', 'converse', '--region', region,
    '--cli-input-json', JSON.stringify(request), '--output', 'json'],
  { encoding: 'utf8', maxBuffer: 1024 * 1024, timeout: 60000 });
  let prediction = { id: item.id };
  try {
    if (run.error) throw run.error;
    if (run.status !== 0) throw new Error(run.stderr.trim() || `AWS CLI exited ${run.status}`);
    const response = JSON.parse(run.stdout);
    metadata.inputTokens += response.usage?.inputTokens || 0;
    metadata.outputTokens += response.usage?.outputTokens || 0;
    if (response.stopReason !== 'end_turn') throw new Error(`stopReason=${response.stopReason}`);
    const text = response.output?.message?.content?.map((block) => block.text || '').join('').trim();
    const parsed = JSON.parse(text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, ''));
    prediction = { id: item.id, ...parsed };
    scoreInquiryPredictions(cases, [prediction]); // Validate labels and reject extra response fields.
  } catch (error) {
    metadata.errors.push({ id: item.id, error: String(error.message).slice(0, 500) });
    prediction = { id: item.id }; // Abstain when the provider response cannot be validated.
  }
  predictions.push(prediction);
  writeFileSync(outputPath, `${JSON.stringify(predictions, null, 2)}\n`);
  writeFileSync(`${outputPath}.meta.json`, `${JSON.stringify(metadata, null, 2)}\n`);
  console.error(`${item.id}: ${Object.hasOwn(prediction, 'type') ? 'classified' : 'abstained'}`);
}

if (metadata.errors.length) process.exitCode = 1;
