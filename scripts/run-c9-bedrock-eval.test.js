import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const runner = fileURLToPath(new URL('./run-c9-bedrock-eval.js', import.meta.url));
const cases = JSON.parse(readFileSync(new URL('../docs/ai-evaluation/cases.json', import.meta.url)));

test('C9 Bedrock runner sends only a validated synthetic message, not truth labels', () => {
  const dir = mkdtempSync(join(tmpdir(), 'c9-bedrock-'));
  try {
    const fakeAws = join(dir, 'aws');
    const captured = join(dir, 'request.json');
    const output = join(dir, 'predictions.json');
    writeFileSync(fakeAws, `#!/usr/bin/env node
import {writeFileSync} from 'node:fs';
const request = JSON.parse(process.argv[process.argv.indexOf('--cli-input-json') + 1]);
writeFileSync(process.env.C9_CAPTURE_PATH, JSON.stringify(request));
console.log(JSON.stringify({stopReason:'end_turn',usage:{inputTokens:1,outputTokens:1},output:{message:{content:[{text:JSON.stringify({type:'donor',pillars:['Education'],valueHint:'amount-stated',spam:false,ownerQueue:'fundraising'})}]}}}));
`);
    chmodSync(fakeAws, 0o755);
    const run = spawnSync(process.execPath, [runner, output, '1', 'us.amazon.nova-lite-v1:0'], {
      encoding: 'utf8', env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, C9_CAPTURE_PATH: captured },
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
