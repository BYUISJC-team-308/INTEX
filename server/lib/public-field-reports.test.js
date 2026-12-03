import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readApprovedVisitMetric } from './public-field-reports.js';
import { ORG_SHORT_NAME } from './org-brand.js';

test('public overview totals only approved, consent-safe reports and dates the latest measure', async () => {
  let calls = 0;
  const result = await readApprovedVisitMetric({
    async query(sql, values) {
      calls += 1;
      assert.match(sql, /e\.review_status = 'approved'/);
      assert.match(sql, /r\.decision = 'approved'/);
      assert.match(sql, /e\.deleted_at IS NULL/);
      assert.match(sql, /c\.withdrawn_at IS NOT NULL/);
      assert.match(sql, /NOT EXISTS/);
      if (calls === 1) return { rows: [{ value: 2, asOf: '2026-12-01' }] };
      assert.deepEqual(values, [['People Served', 'Hours Logged']]);
      assert.match(sql, /sum\(fem\.metric_value\)/);
      return { rows: [
        { name: 'Hours Logged', value: '4.50', asOf: '2026-12-02' },
        { name: 'People Served', value: '12.00', asOf: '2026-11-30' },
      ] };
    },
  });
  assert.equal(calls, 2);
  assert.deepEqual(result, {
    status: 'published', asOf: '2026-12-02', source: `Reviewed ${ORG_SHORT_NAME} field reports`,
    metrics: [
      { key: 'field-visits', title: 'Verified field visits', value: 2 },
      { key: 'people-served', title: 'People served', value: 12 },
      { key: 'hours-logged', title: 'Hours logged', suffix: ' hours', value: 4.5 },
    ],
  });
});

test('public overview remains empty without approved measures', async () => {
  let calls = 0;
  const result = await readApprovedVisitMetric({
    async query() {
      calls += 1;
      return { rows: calls === 1 ? [{ value: 0, asOf: null }] : [] };
    },
  });
  assert.deepEqual(result, { status: 'awaiting_approved_reports', asOf: null, metrics: [] });
});

test('public overview rejects an unsafe database total rather than publishing it', async () => {
  let calls = 0;
  await assert.rejects(readApprovedVisitMetric({
    async query() {
      calls += 1;
      return { rows: calls === 1
        ? [{ value: 0, asOf: null }]
        : [{ name: 'People Served', value: '9007199254740992', asOf: '2026-12-01' }] };
    },
  }), /Invalid public impact metric total/);
});
