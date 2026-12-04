import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';
import pg from 'pg';
import { createApp } from '../index.js';
import { setVerifiedStaff } from '../lib/staff-access.js';

const connectionString = process.env.INTEX_ANDROID_REVIEW_TEST_DATABASE_URL;

test('an Android report enters staff review once and its decision is returned on phone retry', {
  skip: !connectionString && 'Use a disposable local PostgreSQL database with reference data and migrations through 033.',
}, async (t) => {
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(connectionString).hostname));
  const pool = new pg.Pool({ connectionString });
  const suffix = randomUUID();
  const recorder = 'android-test-' + suffix;
  const projectName = 'Fictional Android Project ' + randomUUID();
  let role;
  const server = createApp({
    fieldReview: {
      pool,
      verifyStaff(_req, res, next) {
        if (role) setVerifiedStaff(res, { staffId: 'admin-ui-fixture', role, sessionActive: true, mfaComplete: true });
        next();
      },
    },
    mobileReports: {
      pool,
      verifyIdentity: async () => ({ subject: recorder, sessionActive: true, mfaComplete: true }),
    },
  }).listen(0, '127.0.0.1');
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
  });
  await once(server, 'listening');
  await pool.query(`
    INSERT INTO staff_user (staff_email, staff_name, staff_role, auth_subject, access_role)
    VALUES ($1, 'Android Recorder', 'Field Officer', $2, 'editor')
  `, [recorder + '@example.test', recorder]);
  const { rows: [project] } = await pool.query(`
    INSERT INTO project_or_business (project_name, entity_kind, pillar_id)
    SELECT $1, 'Project', pillar_id FROM pillar WHERE pillar_name = 'Education'
    RETURNING project_id AS "projectId", pillar_id AS "pillarId"
  `, [projectName]);
  const mapping = { ...project, cityKey: 'honiara' };
  const base = 'http://127.0.0.1:' + server.address().port;
  const request = (route, body, method = body ? 'POST' : 'GET') => fetch(base + '/api/' + route, {
    method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  const admin = (route = '', body, method) => request('admin/reports' + route, body, method);
  const sync = (body) => request('field/reports', body);
  const visit = {
    id: suffix, project: 'A fictional project from phone', community: 'Fictional community',
    pillar: 'Education', visitDate: '2026-12-02', entryType: 'Visit', createdAt: Date.now(), photoCount: 0,
    payload: { notes: 'Private Android fixture ' + suffix, hours: '2.50', coordinates: { latitude: 1, longitude: 2 } },
  };
  const match = (id, values = mapping) => admin('/mobile/' + id + '/match', values);
  assert.equal((await sync(visit)).status, 201);
  assert.equal((await match(visit.id)).status, 401);
  role = 'viewer';
  assert.equal((await match(visit.id)).status, 403);
  assert.ok((await (await admin('/mobile')).json()).reports.some(({ id }) => id === visit.id));
  role = 'editor';
  assert.equal((await match(visit.id)).status, 403);

  role = 'admin';
  assert.equal((await match(visit.id, { ...mapping, cityKey: 'unlisted' })).status, 400);
  const attempts = await Promise.all([match(visit.id), match(visit.id)]);
  assert.deepEqual(attempts.map(({ status }) => status).sort(), [200, 201]);
  const [first, second] = await Promise.all(attempts.map((response) => response.json()));
  assert.deepEqual(first, second);
  const queue = await (await admin('?view=pending')).json();
  const linked = queue.reports.filter((report) => report.mobileReportId === visit.id);
  assert.equal(linked.length, 1);
  assert.deepEqual([linked[0].id, linked[0].status, linked[0].recorder, linked[0].cityKey, linked[0].activity, linked[0].note],
    [first.id, 'pending', 'Android Recorder', 'honiara', null, visit.payload.notes]);
  assert.notEqual(Number(linked[0].latitude), visit.payload.coordinates.latitude);
  assert.deepEqual(linked[0].mobileSource, { project: visit.project, community: visit.community, pillar: visit.pillar });
  assert.equal(linked[0].title, visit.project);
  const { rows: [received] } = await pool.query('SELECT received_at FROM mobile_field_reports WHERE id=$1', [visit.id]);
  assert.equal(linked[0].submittedAt, received.received_at.toISOString());
  assert.deepEqual(linked[0].categoryIds, [project.pillarId]);
  assert.deepEqual(linked[0].metrics.map(({ value }) => value), [2.5]);
  assert.ok(!(await (await admin('/mobile')).json()).reports.some(({ id }) => id === visit.id));
  const review = (decision) => admin('/' + first.id + '/review', { decision, revision: first.revision });
  role = 'editor';
  assert.equal((await review('approved')).status, 403);
  role = 'admin';
  assert.equal((await review('approved')).status, 200);
  assert.equal((await review('rejected')).status, 409);
  const retry = await sync(visit);
  assert.equal(retry.status, 200);
  const replay = await retry.json();
  assert.equal(replay.duplicate, true);
  assert.equal(replay.report.id, visit.id);
  assert.equal(replay.report.review_status, 'approved');
  assert.equal((await (await admin('?view=past')).json()).reports.filter((report) => report.mobileReportId === visit.id
    && report.status === 'approved').length, 1);
  assert.ok(!(await (await request('public/map')).text()).includes(suffix));
  const { rows: [audit] } = await pool.query(`
    SELECT count(*)::int AS matches FROM staff_audit_event WHERE action = 'report.mobile_match' AND target_id = $1
  `, [String(first.id)]);
  assert.equal(audit.matches, 1);

  for (const decision of ['approved', 'rejected']) {
    const otherVisit = { ...visit, id: randomUUID() };
    assert.equal((await sync(otherVisit)).status, 201);
    const response = await match(otherVisit.id);
    assert.equal(response.status, 201);
    const { id, revision } = await response.json();
    const result = decision === 'approved'
      ? await admin('/review-batch', { reports: [{ id, revision }] })
      : await admin('/' + id + '/review', { decision, revision });
    assert.equal(result.status, 200);
    assert.equal((await (await sync(otherVisit)).json()).report.review_status, decision);
  }

  const publicImpact = () => Promise.all(['overview', 'map', 'pillars'].map(async (surface) => {
    const response = await request('public/' + surface);
    assert.equal(response.status, 200);
    return response.json();
  }));
  const impactBeforeTest = await publicImpact();
  assert.ok(impactBeforeTest[0].metrics.find((metric) => metric.key === 'field-visits').value > 0);
  const fictionalVisit = { ...visit, id: randomUUID(), project: 'Fictional approval check' };
  assert.equal((await sync(fictionalVisit)).status, 201);
  const fictionalMatch = await match(fictionalVisit.id);
  assert.equal(fictionalMatch.status, 201);
  const fictional = await fictionalMatch.json();
  assert.equal((await admin('/' + fictional.id + '/review', {
    decision: 'approved', revision: fictional.revision, publicMapSummary: 'Fictional test report',
  })).status, 200);
  const past = await (await admin('?view=past')).json();
  assert.ok(past.reports.some((report) => report.mobileReportId === fictionalVisit.id && report.status === 'approved'));
  const titleSortedPast = await (await admin('?view=past&sort=name')).json();
  assert.deepEqual(titleSortedPast.reports.filter(({ id }) => id === first.id || id === fictional.id)
    .map(({ title }) => title), [visit.project, fictionalVisit.project]);
  assert.equal((await (await sync(fictionalVisit)).json()).report.review_status, 'approved');
  assert.deepEqual(await publicImpact(), impactBeforeTest);

  const business = {
    ...visit, id: randomUUID(), ownerId: recorder, entryType: 'Business metrics', pillar: 'Other',
    payload: { schemaVersion: 2, otherPillar: 'Fictional custom pillar', employees: '0', hours: '1.25', revenue: '125.50',
      peopleServed: '99', notes: 'Fictional business report' },
  };
  assert.equal((await sync({ ...business, ownerId: 'another-account' })).status, 403);
  assert.equal((await sync({ ...business, payload: { ...business.payload, otherPillar: '' } })).status, 400);
  assert.equal((await sync(business)).status, 201);
  const queuedBusiness = (await (await admin('/mobile')).json()).reports.find(({ id }) => id === business.id);
  assert.equal(queuedBusiness.otherPillar, 'Fictional custom pillar');
  assert.equal(queuedBusiness.peopleServed, '');
  const matchedBusiness = await match(business.id);
  assert.equal(matchedBusiness.status, 201);
  const { id: businessId } = await matchedBusiness.json();
  const reviewedBusiness = (await (await admin('?view=pending')).json()).reports.find(({ id }) => id === businessId);
  assert.equal(reviewedBusiness.submittedOtherPillar, 'Fictional custom pillar');
  assert.deepEqual(reviewedBusiness.metrics.map(({ value }) => value).sort((a, b) => a - b), [0, 1.25, 125.5]);

  const photo = {
    ...visit, id: randomUUID(), photoCount: 1, payload: { ...visit.payload, consent: true, peopleNames: 'Fictional person' },
  };
  const story = { ...photo, id: randomUUID(), photoCount: 0, entryType: 'Story', payload: { ...photo.payload, hours: '' } };
  const incompatible = { ...visit, id: randomUUID(), entryType: 'Business metrics', payload: { peopleServed: '3' } };
  for (const report of [photo, story, incompatible]) {
    assert.equal((await sync(report)).status, 201);
  }
  const photoFromQueue = (await (await admin('/mobile')).json()).reports.find(({ id }) => id === photo.id);
  assert.equal(photoFromQueue.photoCount, 1);
  assert.equal(photoFromQueue.consent, true);
  assert.equal(Object.hasOwn(photoFromQueue, 'peopleNames'), false);

  const mobileReview = (report, body) => admin('/mobile/' + report.id + '/review', body);
  role = 'editor';
  assert.equal((await mobileReview(photo, { ...mapping, decision: 'approved' })).status, 403);
  assert.equal((await mobileReview(story, { decision: 'rejected', reason: 'Verify story details.' })).status, 403);
  role = 'admin';
  assert.equal((await mobileReview(photo, { ...mapping, decision: 'approved', publicMapSummary: 'Fictional test report' })).status, 201);
  assert.equal((await (await sync(photo)).json()).report.review_status, 'approved');
  const approvedPhoto = (await (await admin('?view=past')).json()).reports.find(({ mobileReportId }) => mobileReportId === photo.id);
  assert.deepEqual([approvedPhoto.status, approvedPhoto.mobilePhotoCount, approvedPhoto.mobileConsent], ['approved', 1, true]);
  assert.deepEqual(approvedPhoto.photos, []);
  assert.deepEqual(approvedPhoto.consents, []);
  assert.deepEqual(await publicImpact(), impactBeforeTest);

  assert.equal((await mobileReview(story, { decision: 'rejected', reason: '   ' })).status, 400);
  assert.equal((await mobileReview(story, { decision: 'rejected', reason: 'Verify story details.' })).status, 200);
  const denied = (await (await admin('/mobile?view=rejected')).json()).reports.find(({ id }) => id === story.id);
  assert.deepEqual([denied.status, denied.denialReason], ['rejected', 'Verify story details.']);
  assert.equal((await (await sync(story)).json()).report.review_status, 'rejected');
  assert.equal((await mobileReview(story, { ...mapping, decision: 'approved' })).status, 409);
  assert.equal((await mobileReview(incompatible, { ...mapping, decision: 'approved' })).status, 422);

  const transfer = { ...photo, id: randomUUID(), photoCount: 2, photoSync: true };
  assert.equal((await sync(transfer)).status, 201);
  const decision = { ...mapping, decision: 'approved', publicMapSummary: 'Fictional test report' };
  assert.equal((await mobileReview(transfer, decision)).status, 409);
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=', 'base64');
  const upload = (id, slot, body = png) => fetch(base + '/api/field/reports/' + id + '/photos/' + slot, {
    method: 'PUT', headers: { 'Content-Type': 'image/png' }, body,
  });
  assert.equal((await upload(visit.id, 1)).status, 409);
  assert.equal((await upload(transfer.id, 3)).status, 409);
  assert.equal((await upload(transfer.id, 1, Buffer.from('invalid'))).status, 400);
  assert.equal((await upload(transfer.id, 1)).status, 200);
  assert.deepEqual((await (await sync(transfer)).json()).report.uploaded, [1]);
  assert.equal((await upload(transfer.id, 1)).status, 200);
  assert.equal((await mobileReview(transfer, decision)).status, 409);
  assert.equal((await upload(transfer.id, 2)).status, 200);
  const image = () => admin('/mobile/' + transfer.id + '/photos/1');
  role = 'viewer';
  assert.equal((await image()).status, 403);
  role = 'admin';
  role = undefined;
  assert.equal((await image()).status, 401);
  role = 'admin';
  const response = await image();
  assert.equal(response.headers.get('content-type'), 'image/png');
  assert.match(response.headers.get('cache-control'), /no-store/);
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), png);
  assert.equal((await mobileReview(transfer, decision)).status, 201);
  assert.deepEqual((await (await sync(transfer)).json()).report.uploaded, [1, 2]);
  assert.deepEqual((await (await admin('?view=past')).json()).reports.find(r => r.mobileReportId === transfer.id).mobilePhotos, [1, 2]);

  const deniedPhoto = { ...transfer, id: randomUUID(), photoCount: 1 };
  assert.equal((await sync(deniedPhoto)).status, 201);
  assert.equal((await upload(deniedPhoto.id, 1)).status, 200);
  assert.equal((await mobileReview(deniedPhoto, { decision: 'rejected' })).status, 200);
  assert.equal((await admin('/mobile/' + deniedPhoto.id + '/photos/1')).status, 200);
  const anotherStory = { ...story, id: randomUUID() };
  assert.equal((await sync(anotherStory)).status, 201);
  assert.equal((await mobileReview(anotherStory, { ...mapping, decision: 'approved' })).status, 201);
  assert.deepEqual(await publicImpact(), impactBeforeTest);

  const legacy = { ...photo, id: randomUUID() };
  assert.equal((await sync(legacy)).status, 201);
  await pool.query("UPDATE mobile_field_reports SET payload = payload - 'consent' WHERE id = $1", [legacy.id]);
  assert.equal((await mobileReview(legacy, { ...mapping, decision: 'approved' })).status, 422);
  assert.equal((await mobileReview(legacy, { decision: 'rejected', reason: 'Consent missing.' })).status, 200);

  const automatic = {
    ...visit, id: randomUUID(), project: projectName.toUpperCase(), community: 'Honiara',
  };
  const privateApproval = { ...automatic, id: randomUUID(), community: 'Unlisted community' };
  const deniedWithoutReason = { ...automatic, id: randomUUID() };
  const unsupportedMeasurement = {
    ...automatic, id: randomUUID(),
    entryType: incompatible.entryType, payload: incompatible.payload,
  };
  for (const report of [automatic, privateApproval, deniedWithoutReason, unsupportedMeasurement]) {
    assert.equal((await sync(report)).status, 201);
  }
  role = 'editor';
  assert.equal((await mobileReview(automatic, { decision: 'approved' })).status, 403);
  role = 'admin';
  const approval = await mobileReview(automatic, { decision: 'approved' });
  assert.equal(approval.status, 201);
  const linkedApproval = await approval.json();
  assert.equal(linkedApproval.status, 'approved');
  const linkedPast = (await (await admin('?view=approved')).json()).reports.find(({ id }) => id === linkedApproval.id);
  assert.deepEqual([linkedPast.mobileReportId, linkedPast.cityKey, linkedPast.categoryIds],
    [automatic.id, 'honiara', [mapping.pillarId]]);
  assert.equal(linkedPast.publicSummary, null);
  assert.equal(linkedPast.title, automatic.project);
  const impactAfterAutomatic = await publicImpact();
  assert.equal(impactAfterAutomatic[0].metrics.find(({ key }) => key === 'field-visits').value,
    impactBeforeTest[0].metrics.find(({ key }) => key === 'field-visits').value + 1);
  assert.ok(!JSON.stringify(impactAfterAutomatic).includes(automatic.payload.notes));

  for (const report of [privateApproval, unsupportedMeasurement]) {
    const response = await mobileReview(report, { decision: 'approved' });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { id: report.id, status: 'approved' });
  }
  const denial = await mobileReview(deniedWithoutReason, { decision: 'rejected' });
  assert.equal(denial.status, 200);
  const originalHistory = (await (await admin('/mobile?view=past')).json()).reports;
  assert.ok(originalHistory.some(({ id, status, denialReason }) =>
    id === deniedWithoutReason.id && status === 'rejected' && denialReason === null));
  assert.ok(originalHistory.some(({ id, status, notes }) =>
    id === privateApproval.id && status === 'approved' && notes === privateApproval.payload.notes));
  const originalApprovals = (await (await admin('/mobile?view=approved')).json()).reports;
  assert.ok(originalApprovals.some(({ id }) => id === privateApproval.id));
  assert.ok(originalApprovals.some(({ id }) => id === unsupportedMeasurement.id));
  assert.ok(!originalApprovals.some(({ id }) => id === deniedWithoutReason.id || id === automatic.id));
  const stillPending = (await (await admin('/mobile')).json()).reports;
  assert.ok(!stillPending.some(({ id }) => [automatic.id, privateApproval.id, deniedWithoutReason.id, unsupportedMeasurement.id].includes(id)));
  assert.equal((await (await sync(privateApproval)).json()).report.review_status, 'approved');
  assert.equal((await (await sync(deniedWithoutReason)).json()).report.review_status, 'rejected');
  assert.equal((await mobileReview(privateApproval, { decision: 'rejected' })).status, 409);
  assert.deepEqual(await publicImpact(), impactAfterAutomatic);
});
