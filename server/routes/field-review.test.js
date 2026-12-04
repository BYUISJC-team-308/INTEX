import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';
import pg from 'pg';
import { createApp } from '../index.js';
import { setVerifiedStaff } from '../lib/staff-access.js';

const connectionString = process.env.INTEX_REVIEW_TEST_DATABASE_URL;

test('field reports persist through creation, review, edits and deletion with role checks', {
  skip: !connectionString && 'Use a disposable local PostgreSQL database with the IS 402 setup and field migrations through 022.',
}, async (t) => {
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(connectionString).hostname));
  const pool = new pg.Pool({ connectionString });
  const { rows: [recorder] } = await pool.query(`
    UPDATE staff_user SET auth_subject = 'fixture-user' WHERE staff_user_id = 1 RETURNING staff_name
  `);
  assert.ok(recorder, 'Load the rehearsal staff fixture before running this test');
  let role;
  const server = createApp({ fieldReview: {
    pool,
    verifyStaff(_req, res, next) {
      if (role) setVerifiedStaff(res, { staffId: 'fixture-user', role, sessionActive: true, mfaComplete: true });
      next();
    },
  } }).listen(0, '127.0.0.1');
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
  });
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  const send = (method, route, body) => fetch(base + '/api/admin/reports' + route, {
    method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  const queue = async () => (await send('GET', '')).json();
  const overview = async () => (await fetch(base + '/api/public/overview')).json();
  const map = async () => (await fetch(base + '/api/public/map')).json();
  const pillars = async () => (await fetch(base + '/api/public/pillars')).json();
  const feature = {
    projectId: 1, type: 'visit', date: '2026-11-30', activity: 'Installed sample tank',
    cityKey: 'honiara', categoryIds: [1, 2], metrics: [{ id: 2, value: 2.5 }],
    note: 'Private fixture note', clientEntryId: randomUUID(),
  };
  assert.equal((await send('GET', '')).status, 401);
  assert.equal((await send('GET', '/metrics')).status, 401);
  assert.equal((await send('POST', '', feature)).status, 401);
  role = 'viewer';
  assert.equal((await send('POST', '', feature)).status, 403);
  role = 'editor';
  assert.equal((await send('POST', '', { ...feature, cityKey: 'unlisted' })).status, 400);
  const created = await send('POST', '', { ...feature, latitude: 0, longitude: 0 });
  assert.equal(created.status, 201);
  const { id, revision } = await created.json();
  const createdAudit = await pool.query(
    "SELECT actor_id, surface, action, target_id FROM staff_audit_event WHERE action = 'report.create' AND target_id = $1 ORDER BY audit_event_id DESC LIMIT 1",
    [String(id)],
  );
  assert.deepEqual(createdAudit.rows[0], { actor_id: 'fixture-user', surface: 'admin', action: 'report.create', target_id: String(id) });
  assert.equal((await send('POST', '', feature)).status, 409);
  const read = await send('GET', '');
  assert.equal(read.headers.get('cache-control'), 'no-store');
  const report = (await read.json()).reports.find((row) => row.id === id);
  assert.deepEqual([report.status, report.recorder, Number(report.latitude), Number(report.longitude)],
    ['pending', recorder.staff_name, -9.433, 159.95]);
  assert.deepEqual(report.categoryIds, [1, 2]);
  assert.deepEqual(report.metrics, feature.metrics);
  assert.equal(report.activity, feature.activity);
  assert.equal(report.title, report.project);
  assert.equal(report.date, feature.date);
  const { rows: [recorded] } = await pool.query('SELECT recorded_at FROM field_entry WHERE field_entry_id=$1', [id]);
  assert.equal(report.submittedAt, recorded.recorded_at.toISOString());
  assert.deepEqual((await map()).entries, []);
  assert.deepEqual((await pillars()).pillars, {});
  const staffMetric = await send('GET', '/metrics');
  assert.equal(staffMetric.headers.get('cache-control'), 'no-store');
  assert.ok((await staffMetric.json()).pending >= 1);
  const review = (value, decision = 'approved', publicMapSummary) =>
    send('POST', '/' + id + '/review', { decision, revision: value, publicMapSummary });
  assert.equal((await review(revision)).status, 403);
  assert.equal((await send('PATCH', '/' + id, { ...feature, revision })).status, 403);
  assert.equal((await send('DELETE', '/' + id, { revision })).status, 403);

  role = 'admin';
  assert.equal((await review(revision, 'approved', 'Installed a public rainwater tank.')).status, 200);
  const reviewAudit = await pool.query(
    "SELECT actor_id, outcome FROM staff_audit_event WHERE action = 'report.review' AND target_id = $1 ORDER BY audit_event_id DESC LIMIT 1",
    [String(id)],
  );
  assert.deepEqual(reviewAudit.rows[0], { actor_id: 'fixture-user', outcome: 'allowed' });
  assert.equal((await review(revision, 'rejected')).status, 409);
  const approved = await overview();
  assert.equal(approved.metrics[0].value, 1);
  assert.equal(approved.asOf, feature.date);
  assert.deepEqual(approved.metrics.find((metric) => metric.key === 'hours-logged'),
    { key: 'hours-logged', title: 'Hours logged', suffix: ' hours', value: 2.5 });
  assert.doesNotMatch(JSON.stringify(approved), /Private fixture note|fixture-user/);
  // City coordinates come from the catalog even if stored GPS differs.
  await pool.query('UPDATE field_entry SET latitude = -9.44, longitude = 159.97 WHERE field_entry_id = $1', [id]);
  const firstMap = await map();
  assert.deepEqual(firstMap.entries, [{
    id: 'honiara', title: 'Honiara', latitude: -9.433, longitude: 159.95, status: 'approved',
    visibility: 'public', consentGranted: true, locationPrecision: 'community',
    reportCount: 1, pillars: ['Basic Human Needs', 'Education'],
    activities: [{ summary: 'Installed a public rainwater tank.', date: feature.date,
      project: report.project, pillars: ['Basic Human Needs', 'Education'] }],
  }]);
  const pillarActivity = Object.fromEntries(Object.entries((await pillars()).pillars)
    .map(([key, activities]) => [key, activities.map(({ summary, date }) => ({ summary, date }))]));
  assert.deepEqual(pillarActivity, {
    education: [{ summary: 'Installed a public rainwater tank.', date: feature.date }],
    'water-shelter': [{ summary: 'Installed a public rainwater tank.', date: feature.date }],
  });
  const corrected = await send('PATCH', '/' + id, { ...feature, cityKey: 'auki', revision, activity: 'Repaired sample tank' });
  assert.equal(corrected.status, 200);
  const next = (await corrected.json()).revision;
  assert.equal((await queue()).reports.find((row) => row.id === id).status, 'pending');
  assert.deepEqual((await overview()).metrics, []);
  assert.deepEqual((await map()).entries, []);
  assert.equal((await review(revision)).status, 409);
  assert.equal((await review(next)).status, 200);
  assert.equal((await overview()).metrics[0].value, 1);
  assert.equal((await overview()).metrics.find((metric) => metric.key === 'hours-logged').value, 2.5);
  const auki = (await map()).entries[0];
  assert.equal(auki.id, 'auki');
  assert.equal(auki.reportCount, 1);
  assert.deepEqual(auki.pillars, ['Basic Human Needs', 'Education']);
  assert.deepEqual(auki.activities, [{ summary: 'Project visit', date: feature.date,
    project: report.project, pillars: ['Basic Human Needs', 'Education'] }]);

  const photos = await pool.query(`
    INSERT INTO entry_photo (field_entry_id, photo_url) VALUES ($1, 'fixture-1.jpg'), ($1, 'fixture-2.jpg')
    RETURNING photo_id
  `, [id]);
  assert.deepEqual((await overview()).metrics, []);
  assert.deepEqual((await map()).entries, []);
  for (const { photo_id } of photos.rows) {
    await pool.query(`INSERT INTO entry_person_consent
      (field_entry_id, photo_id, person_name, consent_recorded, is_minor) VALUES ($1, $2, 'Sample', true, false)`, [id, photo_id]);
  }
  assert.equal((await overview()).metrics[0].value, 1);
  const firstPhoto = photos.rows[0].photo_id;
  await assert.rejects(pool.query(`INSERT INTO entry_person_consent
      (field_entry_id, photo_id, person_name, consent_recorded, is_minor) VALUES ($1, $2, 'Sample', true, false)`, [id, firstPhoto]),
  { code: '23505' });
  await pool.query('UPDATE entry_person_consent SET withdrawn_at = now() WHERE field_entry_id = $1 AND photo_id = $2', [id, firstPhoto]);
  assert.deepEqual((await overview()).metrics, []);
  assert.deepEqual((await map()).entries, []);
  const withEvidence = (await queue()).reports.find((row) => row.id === id);
  assert.equal(withEvidence.photos.length, 2);
  assert.ok(withEvidence.consents.some((record) => record.withdrawnAt));
  assert.equal((await send('DELETE', '/' + id, { revision: next })).status, 204);
  assert.ok(!(await queue()).reports.some((row) => row.id === id));
  const { rows } = await pool.query('SELECT revision, reviewer_subject FROM field_entry_review WHERE field_entry_id = $1 ORDER BY revision', [id]);
  assert.deepEqual(rows, [{ revision, reviewer_subject: 'fixture-user' }, { revision: next, reviewer_subject: 'fixture-user' }]);

  const another = await send('POST', '', { ...feature, clientEntryId: randomUUID() }).then((res) => res.json());
  const approveAnother = (row, publicMapSummary, decision = 'approved') => send('POST', '/' + row.id + '/review',
    { revision: row.revision, decision, publicMapSummary });
  assert.equal((await approveAnother(another, 'Repaired a well.')).status, 200);
  assert.equal((await overview()).metrics[0].value, 1);
  const sameCity = await send('POST', '', { ...feature, clientEntryId: randomUUID() }).then((res) => res.json());
  assert.equal((await approveAnother(sameCity, 'Serviced a water pump.')).status, 200);
  assert.equal((await overview()).metrics.find((metric) => metric.key === 'hours-logged').value, 5);
  const rejected = await send('POST', '', { ...feature, cityKey: 'gizo', clientEntryId: randomUUID() }).then((res) => res.json());
  assert.equal((await approveAnother(rejected, undefined, 'rejected')).status, 200);
  assert.equal((await overview()).metrics.find((metric) => metric.key === 'hours-logged').value, 5);
  const approvedQueue = await send('GET', '?view=approved').then((res) => res.json());
  const rejectedQueue = await send('GET', '?view=rejected').then((res) => res.json());
  assert.deepEqual(new Set(approvedQueue.reports.map(({ id }) => id)), new Set([another.id, sameCity.id]));
  assert.deepEqual(rejectedQueue.reports.map(({ id }) => id), [rejected.id]);
  const impactBeforeUnconsentedStory = await Promise.all([overview(), map(), pillars()]);
  const { metrics } = await send('GET', '/options').then((res) => res.json());
  const peopleServed = metrics.find(({ name }) => name === 'People Served').id;
  const unconsentedStory = await send('POST', '', {
    ...feature, type: 'story', cityKey: 'gizo', activity: 'Unconsented fictional story',
    metrics: [{ id: peopleServed, value: 7 }], clientEntryId: randomUUID(),
  }).then((res) => res.json());
  assert.equal((await approveAnother(unconsentedStory, 'Unconsented fictional story')).status, 200);
  assert.deepEqual(await Promise.all([overview(), map(), pillars()]), impactBeforeUnconsentedStory);

  const story = await send('POST', '', { ...feature, type: 'story', cityKey: 'gizo', metrics: [{ id: peopleServed, value: 3 }], clientEntryId: randomUUID() })
    .then((res) => res.json());
  const photo = (await pool.query(`INSERT INTO entry_photo (field_entry_id, photo_url, inline_jpeg)
    VALUES ($1, 'sample-story.jpg', decode('ffd8ffe000104a46494600010100000100010000ffd9', 'hex')) RETURNING photo_id`, [story.id])).rows[0];
  const consent = { person: 'Fictional participant', minor: true, guardian: '', guardianConsent: false, given: true, date: '2026-11-29' };
  const consentRoute = '/' + story.id + '/consents';
  assert.equal((await send('POST', consentRoute, { ...consent, photoId: photo.photo_id })).status, 400);
  assert.equal((await send('POST', consentRoute, { ...consent, photoId: photo.photo_id,
    guardian: 'Fictional guardian', guardianConsent: true })).status, 201);
  assert.equal((await send('POST', consentRoute, { ...consent, minor: false, photoId: null })).status, 201);
  assert.equal((await approveAnother(story, 'Community education story.')).status, 200);
  assert.equal((await overview()).metrics.find((metric) => metric.key === 'people-served').value, 3);
  const publicGizo = (await map()).entries.find((entry) => entry.id === 'gizo');
  assert.equal(publicGizo.photoConsentGranted, true);
  assert.equal(publicGizo.photoUrl, `/media/public/field-reports/${story.id}/photos/${photo.photo_id}.jpg`);
  const publicPhoto = await fetch(base + publicGizo.photoUrl);
  assert.equal(publicPhoto.status, 200);
  assert.equal(publicPhoto.headers.get('content-type'), 'image/jpeg');
  assert.equal(publicPhoto.headers.get('cache-control'), 'no-store');
  const storyReport = (await queue()).reports.find((record) => record.id === story.id);
  const grant = storyReport.consents.find((record) => record.photoId === photo.photo_id);
  role = 'editor';
  assert.equal((await send('POST', consentRoute + '/' + grant.id + '/withdraw', {})).status, 204);
  assert.equal((await fetch(base + publicGizo.photoUrl)).status, 404);
  role = 'admin';
  assert.ok(!(await pillars()).pillars.education.some((item) => item.summary === 'Community education story.'));
  assert.ok(!(await overview()).metrics.some((metric) => metric.key === 'people-served'));
  const grouped = await map();
  assert.equal(grouped.entries.length, 1);
  assert.deepEqual(grouped.entries[0].activities.map((item) => item.summary), ['Serviced a water pump.', 'Repaired a well.']);
  assert.equal((await send('DELETE', '/' + another.id, { revision: another.revision })).status, 204);
  assert.deepEqual((await map()).entries[0].activities.map((item) => item.summary), ['Serviced a water pump.']);
  assert.equal((await overview()).metrics.find((metric) => metric.key === 'hours-logged').value, 2.5);
  assert.equal((await send('DELETE', '/' + sameCity.id, { revision: sameCity.revision })).status, 204);
  assert.deepEqual((await overview()).metrics, []);
  assert.deepEqual((await map()).entries, []);
  assert.deepEqual((await pillars()).pillars, {});

  const items = await Promise.all(['Batch fixture A', 'Batch fixture B'].map(async (activity) => {
    const response = await send('POST', '', { ...feature, activity, clientEntryId: randomUUID() });
    assert.equal(response.status, 201);
    const { id, revision } = await response.json();
    return { id, revision };
  }));
  const staleBatch = await send('POST', '/review-batch', { reports: [items[0], { ...items[1], revision: items[1].revision + 1 }] });
  assert.equal(staleBatch.status, 409);
  const ids = new Set(items.map(({ id }) => id));
  assert.deepEqual((await queue()).reports.filter(({ id }) => ids.has(id)).map(({ status }) => status), ['pending', 'pending']);
  const reviewed = await send('POST', '/review-batch', { reports: items });
  assert.equal(reviewed.status, 200);
  assert.deepEqual(await reviewed.json(), { approved: 2 });
  assert.deepEqual((await queue()).reports.filter(({ id }) => ids.has(id)).map(({ status }) => status), ['approved', 'approved']);
});
