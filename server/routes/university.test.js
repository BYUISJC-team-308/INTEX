import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import pg from 'pg';
import { createApp } from '../index.js';
import { setVerifiedStaff } from '../lib/staff-access.js';

const connectionString = process.env.INTEX_UNIVERSITY_TEST_DATABASE_URL;

test('university intake stays disabled with the default app', async (t) => {
  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port + '/api';
  const response = await fetch(base + '/public/university/problems');
  assert.deepEqual(await response.json(), { available: false, problems: [] });
  assert.equal((await fetch(base + '/admin/university/problems')).status, 503);
});

test('university applicants keep separate scores and only the approved team can track milestones and funding', {
  skip: !connectionString && 'Set INTEX_UNIVERSITY_TEST_DATABASE_URL to a disposable local database with migrations and test-staff.',
}, async (t) => {
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(connectionString).hostname));
  const pool = new pg.Pool({ connectionString });
  let role;
  const server = createApp({ university: {
    pool, intakeEnabled: true,
    verifyStaff(_req, res, next) {
      if (role) setVerifiedStaff(res, { staffId: 'test-staff', role, sessionActive: true, mfaComplete: true });
      next();
    },
  } }).listen(0, '127.0.0.1');
  let id;
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    try {
      if (id) {
        for (const table of ['university_milestone_report', 'university_funding_release']) {
          await pool.query(`DELETE FROM ${table} WHERE milestone_id IN (
            SELECT milestone_id FROM university_milestone JOIN university_application USING (application_id) WHERE problem_id = $1
          )`, [id]);
        }
        await pool.query(`DELETE FROM university_milestone WHERE application_id IN (
          SELECT application_id FROM university_application WHERE problem_id = $1
        )`, [id]);
        await pool.query(`
          DELETE FROM university_application_review
          WHERE application_id IN (SELECT application_id FROM university_application WHERE problem_id = $1)
        `, [id]);
        await pool.query('DELETE FROM university_application WHERE problem_id = $1', [id]);
        await pool.query('DELETE FROM university_problem WHERE problem_id = $1', [id]);
      }
    } finally {
      await pool.end();
    }
  });
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port + '/api';
  const staff = base + '/admin/university/problems';
  const publicBoard = base + '/public/university/problems';
  const list = () => fetch(publicBoard).then((res) => res.json());
  const send = (url, method, payload) => fetch(url, {
    method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
  });
  const problem = { title: 'Sample clean water project', description: 'Assess local tank maintenance options.' };
  const application = { teamName: 'Demo Pacific University', contactName: 'Test Student', email: 'team@example.test', proposal: 'Survey tank maintenance needs.' };
  const other = { ...application, teamName: 'Example Technical College', email: 'other-team@example.test' };
  role = 'editor';
  const created = await send(staff, 'POST', problem);
  assert.equal(created.status, 201);
  ({ id } = await created.json());
  const apply = (payload) => send(`${publicBoard}/${id}/applications`, 'POST', payload);
  const queue = `${staff}/${id}/applications`;
  const change = (status) => send(`${staff}/${id}/status`, 'PATCH', { status });
  assert.ok(!(await list()).problems.some((problem) => problem.id === id));
  assert.equal((await apply(application)).status, 404);
  assert.equal((await change('open')).status, 403);
  role = 'admin';
  assert.equal((await change('open')).status, 200);
  assert.deepEqual((await list()).problems.find((problem) => problem.id === id), { id, ...problem });
  assert.equal((await apply({ ...application, proposal: '' })).status, 400);
  assert.equal((await apply({ ...application, website: 'spam' })).status, 202);
  assert.equal((await fetch(queue).then((res) => res.json())).applications.length, 0);
  assert.equal((await apply(application)).status, 202);
  assert.equal((await apply({ ...application, email: 'TEAM@example.test', proposal: 'Retry' })).status, 202);
  assert.equal((await apply(other)).status, 202);
  role = 'editor';
  const applications = async () => (await fetch(queue).then((res) => res.json())).applications;
  const saved = await applications();
  assert.equal(saved.length, 2);
  const first = saved.find(({ email }) => email === application.email);
  const second = saved.find(({ email }) => email === other.email);
  const { teamName, contactName, email, proposal } = first;
  assert.deepEqual({ teamName, contactName, email, proposal }, application);
  assert.equal(first.review, null);
  assert.equal(second.review, null);
  assert.ok(!JSON.stringify(await list()).includes(application.email));
  const score = (id, ratings, revision = 0) => send(`${queue}/${id}/score`, 'PUT', { ...ratings, revision });
  const approve = (id, revision) => send(`${queue}/${id}/approve`, 'POST', { revision });
  const firstScores = { projectFit: 5, feasibility: 4, teamReadiness: 4, communityBenefit: 5 };
  const secondScores = { projectFit: 4, feasibility: 2, teamReadiness: 3, communityBenefit: 4 };
  assert.equal((await score(first.id, firstScores)).status, 403);
  assert.equal((await approve(first.id, 1)).status, 403);
  role = 'viewer';
  assert.equal((await fetch(queue)).status, 403);
  assert.equal((await approve(first.id, 1)).status, 403);
  role = undefined;
  assert.equal((await fetch(queue)).status, 401);
  assert.equal((await approve(first.id, 1)).status, 401);
  role = 'admin';
  assert.equal((await approve(first.id, 1)).status, 409);
  assert.equal((await score(first.id, { ...firstScores, projectFit: 6 })).status, 400);
  assert.equal((await score(first.id, { ...firstScores, projectFit: 1.5 })).status, 400);
  assert.equal((await score(first.id, firstScores, 1)).status, 409);
  for (const [id, ratings, total] of [[first.id, firstScores, 18], [second.id, secondScores, 13]]) {
    const response = await score(id, ratings);
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).review, { ...ratings, total, revision: 1, rubricVersion: 'demo-v1', approvedAt: null });
  }
  assert.equal((await score(first.id, firstScores, 1)).status, 200);
  assert.equal((await approve(first.id, 1)).status, 409);
  role = 'editor';
  assert.equal((await approve(first.id, 2)).status, 403);
  role = 'admin';
  const approval = await approve(first.id, 2);
  assert.equal(approval.status, 200);
  assert.ok((await approval.json()).review.approvedAt);
  assert.equal((await score(first.id, firstScores, 3)).status, 409);
  assert.equal((await approve(first.id, 3)).status, 409);
  const persisted = await applications();
  assert.equal(persisted.find(({ id }) => id === first.id).review.total, 18);
  assert.ok(persisted.find(({ id }) => id === first.id).review.approvedAt);
  assert.equal(persisted.find(({ id }) => id === second.id).review.total, 13);
  assert.equal(persisted.find(({ id }) => id === second.id).review.approvedAt, null);
  const attribution = await pool.query(`
    SELECT scorer.auth_subject AS scored_by, approver.auth_subject AS approved_by
    FROM university_application_review r
    JOIN staff_user scorer ON scorer.staff_user_id = r.scored_by_staff_id
    JOIN staff_user approver ON approver.staff_user_id = r.approved_by_staff_id
    WHERE r.application_id = $1
  `, [first.id]);
  assert.deepEqual(attribution.rows, [{ scored_by: 'test-staff', approved_by: 'test-staff' }]);
  assert.ok(!(await list()).problems.some((problem) => 'review' in problem));
  assert.equal((await change('closed')).status, 200);
  assert.ok(!(await list()).problems.some((problem) => problem.id === id));
  assert.equal((await apply(application)).status, 404);
  assert.equal((await applications()).length, 2);

  const milestoneBase = (teamId) => `${queue}/${teamId}/milestones`;
  const milestones = milestoneBase(first.id);
  const plan = { title: 'Pilot tank maintenance checklist', targetDate: '2026-12-03' };
  assert.equal((await fetch(milestoneBase(second.id))).status, 404);
  assert.equal((await send(milestoneBase(second.id), 'POST', plan)).status, 404);
  assert.equal((await fetch(`${staff}/${id + 1}/applications/${first.id}/milestones`)).status, 404);
  role = undefined;
  assert.equal((await fetch(milestones)).status, 401);
  role = 'viewer';
  assert.equal((await fetch(milestones)).status, 403);
  role = 'editor';
  assert.equal((await send(milestones, 'POST', { ...plan, targetDate: '2026-02-30' })).status, 400);
  const createdMilestone = await send(milestones, 'POST', plan);
  assert.equal(createdMilestone.status, 201);
  const { id: milestoneId } = await createdMilestone.json();
  const detail = `${milestones}/${milestoneId}`;
  const progress = { reportedOn: '2026-12-02', summary: 'Tested the draft checklist and logged feedback from the pilot.' };
  const release = { releasedOn: '2026-12-03', amount: '1250.50', reference: 'DEMO-SBD-001' };
  assert.equal((await send(detail + '/status', 'PATCH', { status: 'in_progress', revision: 1 })).status, 200);
  assert.equal((await send(detail + '/status', 'PATCH', { status: 'complete', revision: 1 })).status, 409);
  assert.equal((await send(detail + '/reports', 'POST', progress)).status, 201);
  assert.equal((await send(detail + '/status', 'PATCH', { status: 'complete', revision: 2 })).status, 200);
  assert.equal((await send(detail + '/releases', 'POST', release)).status, 403);
  role = 'admin';
  assert.equal((await send(detail + '/releases', 'POST', { ...release, amount: '1250.501' })).status, 400);
  assert.equal((await send(detail + '/releases', 'POST', release)).status, 201);
  assert.equal((await send(detail + '/releases', 'POST', { ...release, reference: release.reference.toLowerCase() })).status, 409);
  role = 'editor';
  const history = (await fetch(milestones).then((response) => response.json())).milestones;
  assert.equal(history.length, 1);
  const [milestone] = history;
  assert.deepEqual({ title: milestone.title, targetDate: milestone.targetDate }, plan);
  assert.equal(milestone.status, 'complete');
  assert.deepEqual(milestone.reports.map(({ reportedOn, summary }) => ({ reportedOn, summary })), [progress]);
  assert.deepEqual(milestone.releases.map(({ releasedOn, amount, reference }) => ({ releasedOn, amount, reference })), [release]);
  assert.equal((await fetch(`${publicBoard}/${id}/applications/${first.id}/milestones`)).status, 404);
});
