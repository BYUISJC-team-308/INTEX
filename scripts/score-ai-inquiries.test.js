import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const cases = JSON.parse(readFileSync(new URL('../docs/ai-evaluation/cases.json', import.meta.url)));
const runner = fileURLToPath(new URL('./score-ai-inquiries.js', import.meta.url));

test('C9 runner marks partial results incomplete and identifies the fixture', () => {
  const dir = mkdtempSync(join(tmpdir(), 'c9-score-'));
  try {
    const file = join(dir, 'predictions.json');
    writeFileSync(file, JSON.stringify([{ id: cases[0].id, type: cases[0].expected.type }]));
    const run = spawnSync(process.execPath, [runner, file, 'test-model', 'test-prompt'], { encoding: 'utf8' });
    assert.equal(run.status, 1);
    const report = JSON.parse(run.stdout);
    assert.equal(report.complete, false);
    assert.equal(report.predictionCount, 1);
    assert.match(report.datasetSha256, /^[a-f0-9]{64}$/);
    assert.equal(report.model, 'test-model');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('C9 runner rejects private or unexpected prediction fields', () => {
  const dir = mkdtempSync(join(tmpdir(), 'c9-score-'));
  try {
    const file = join(dir, 'predictions.json');
    writeFileSync(file, JSON.stringify([{ id: cases[0].id, message: 'must not be copied' }]));
    const run = spawnSync(process.execPath, [runner, file, 'test-model', 'test-prompt'], { encoding: 'utf8' });
    assert.equal(run.status, 2);
    assert.match(run.stderr, /allowlisted labels/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
