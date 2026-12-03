#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { scoreInquiryPredictions } from '../server/lib/ai-evaluation.js';

const [predictionsPath, model, promptVersion] = process.argv.slice(2);
if (!predictionsPath || !model || !promptVersion) {
  console.error('Usage: node scripts/score-ai-inquiries.js <predictions.json> <model-id> <prompt-version>');
  process.exit(2);
}

try {
  const fixtureBytes = readFileSync(new URL('../docs/ai-evaluation/cases.json', import.meta.url));
  const cases = JSON.parse(fixtureBytes);
  const predictions = JSON.parse(readFileSync(predictionsPath, 'utf8'));
  const metrics = scoreInquiryPredictions(cases, predictions);
  const report = {
    evaluatedAt: new Date().toISOString(),
    model,
    promptVersion,
    datasetSha256: createHash('sha256').update(fixtureBytes).digest('hex'),
    ...metrics,
    complete: metrics.predictionCount === metrics.caseCount
      && Object.values(metrics.fields).every((field) => field.attempted === metrics.caseCount),
  };
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (!report.complete) process.exitCode = 1;
} catch (error) {
  console.error(`C9 scoring failed: ${error.message}`);
  process.exitCode = 2;
}
