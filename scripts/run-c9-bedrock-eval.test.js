import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const runner = fileURLToPath(new URL('./run-c9-bedrock-eval.js', import.meta.url));
const cases = JSON.parse(readFileSync(new URL('../docs/ai-evaluation/cases.json', import.meta.url)));

test('C9 Bedrock runner sends only a validated synthetic message, not truth labels', () => {
  const dir = mkdtempSync(join(tmpdir(), 'c9-bedrock-'));
  try {
    const preload = join(dir, 'mock-aws.mjs');
    const captured = join(dir, 'request.json');
    const output = join(dir, 'predictions.json');
    // Stub the process boundary in the runner so no shell wrapper or real AWS CLI is needed.
    writeFileSync(preload, `import assert from 'node:assert/strict';
import childProcess from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';

childProcess.spawnSync = (command, args) => {
  assert.equal(command, 'aws');
  assert.deepEqual(args.slice(0, 2), ['bedrock-runtime', 'converse']);
  const requestIndex = args.indexOf('--cli-input-json');
  assert.ok(requestIndex >= 0);
  writeFileSync(process.env.C9_CAPTURE_PATH, args[requestIndex + 1]);
  const prediction = { type: 'donor', pillars: ['Education'], valueHint: 'amount-stated', spam: false, ownerQueue: 'fundraising' };
  return { status: 0, stderr: '', stdout: JSON.stringify({
    stopReason: 'end_turn',
    usage: { inputTokens: 1, outputTokens: 1 },
    output: { message: { content: [{ text: JSON.stringify(prediction) }] } },
  }) };
};
syncBuiltinESMExports();
`);
    const run = spawnSync(process.execPath, ['--import', pathToFileURL(preload).href, runner, output, '1', 'us.amazon.nova-lite-v1:0'], {
      encoding: 'utf8', env: { ...process.env, C9_CAPTURE_PATH: captured },
    });
    assert.equal(run.status, 0, run.stderr);
    const request = JSON.parse(readFileSync(captured, 'utf8'));
    assert.equal(request.messages[0].content[0].text, cases[0].message);
    assert.equal(request.modelId, 'us.amazon.nova-lite-v1:0');
    assert.equal(request.inferenceConfig.maxTokens, 220);
    assert.doesNotMatch(JSON.stringify(request), /replyReviewGoal|"expected"|"synthetic"/);
    assert.equal(JSON.parse(readFileSync(output, 'utf8')).length, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
