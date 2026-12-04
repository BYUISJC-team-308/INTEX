import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import pg from 'pg';
import { createApp } from '../index.js';
import { setVerifiedStaff } from '../lib/staff-access.js';

const connectionString = process.env.INTEX_STORY_TEST_DATABASE_URL;

test('disabled story storage reports its status without caching it', async (t) => {
  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  const [publicFeed, adminStories] = await Promise.all([
    fetch(base + '/api/public/stories'), fetch(base + '/api/admin/stories'),
  ]);
  assert.equal(publicFeed.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await publicFeed.json(), { available: false });
  assert.equal(adminStories.status, 503);
  assert.equal(adminStories.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await adminStories.json(), { error: 'story_storage_not_configured' });
});

test('shared stories keep drafts and consent private, and publish one current version', {
  skip: !connectionString && 'Use a disposable PostgreSQL database with migration 021.',
}, async (t) => {
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(connectionString).hostname));
  const pool = new pg.Pool({ connectionString });
  const roles = { 'story-editor': 'editor', 'story-other': 'editor', 'story-admin': 'admin' };
  const server = createApp({ websiteStories: { pool, verifyStaff(req, res, next) {
    const staffId = req.get('x-test-actor');
    if (Object.hasOwn(roles, staffId)) setVerifiedStaff(res, { staffId, role: roles[staffId], sessionActive: true, mfaComplete: true });
    next();
  } } }).listen(0, '127.0.0.1');
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
  });
  await once(server, 'listening');
  for (const [subject, role] of Object.entries(roles)) {
    await pool.query(`
      INSERT INTO staff_user (staff_email, staff_name, staff_role, auth_subject, access_role)
      VALUES ($1,$2,$3,$2,$3) ON CONFLICT (auth_subject) DO NOTHING
    `, [subject + '@example.test', subject, role]);
  }
  const base = 'http://127.0.0.1:' + server.address().port;
  const api = '/api/admin/stories';
  const id = randomUUID();
  const photoId = randomUUID();
  const path = api + '/' + id;
  const jpeg = readFileSync(new URL('../../client/public/assets/stories/demo-covers.jpg', import.meta.url));
  // Use the existing source image marker sequence as a small JPEG boundary fixture.
  const bytes = Buffer.concat([jpeg.subarray(0, 32), jpeg.subarray(-2)]);
  const src = 'data:image/jpeg;base64,' + bytes.toString('base64');
  const consent = [{ id: randomUUID(), person: 'Test author', giver: 'Private story approver', date: '2025-01-01',
    isMinor: false, guardianConfirmed: false }];
  const photoConsent = [{ id: randomUUID(), person: 'Test subject', giver: 'Private guardian', date: '2025-01-02',
    isMinor: true, guardianConfirmed: false }];
  const story = { title: 'Test story', body: 'Initial story', location: 'Auki', beneficiaries: 'Students', consent,
    images: [{ id: photoId, src, alt: 'Test photo', consent: photoConsent }] };
  const call = (route, actor, method = 'GET', data) => fetch(base + route, {
    method, headers: { 'Content-Type': 'application/json', ...(actor && { 'x-test-actor': actor }) },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  const feed = async () => (await call('/api/public/stories')).json();
  const updates = async (query = '') => (await call('/api/public/updates' + query)).json();
  const photoRoute = '/api/public/stories/' + id + '/photos/' + photoId;
  assert.equal((await call(api)).status, 401);
  assert.equal((await call(path + '/draft', 'story-editor', 'PUT', { story })).status, 201);
  assert.equal((await feed()).stories.some((record) => record.id === id), false);
  assert.equal((await updates()).updates.some((record) => record.storyId === id), false);
  assert.equal((await call(photoRoute)).status, 404);
  assert.equal((await call(path + '/draft')).status, 401);
  assert.equal((await call(path + '/draft', 'story-other')).status, 403);
  assert.equal((await call(path + '/draft', 'story-other', 'PUT', { revision: 1, story })).status, 404);
  assert.equal((await (await call(api, 'story-other')).json()).stories.some((record) => record.id === id), false);
  const privateDraft = (await (await call(path + '/draft', 'story-admin')).json()).story;
  assert.equal(privateDraft.title, story.title);
  assert.deepEqual(privateDraft.consent, consent);
  assert.deepEqual(privateDraft.images[0].consent, photoConsent);
  assert.equal((await call(path + '/publish', 'story-editor', 'POST', { revision: 1 })).status, 403);
  assert.equal((await call(path + '/publish', 'story-admin', 'POST', { revision: 1 })).status, 400);
  photoConsent[0].guardianConfirmed = true;
  assert.equal((await call(path + '/draft', 'story-editor', 'PUT', { revision: 1, story })).status, 200);
  assert.equal((await call(path + '/publish', 'story-admin', 'POST', { revision: 1 })).status, 409);
  assert.equal((await call(path + '/publish', 'story-admin', 'POST', { revision: 2 })).status, 200);
  const published = (await feed()).stories.find((record) => record.id === id).post;
  assert.deepEqual(published.images, [{ id: photoId, src: photoRoute, alt: 'Test photo' }]);
  assert.equal(published.title, story.title);
  assert.equal(published.consent, undefined);
  assert.equal(JSON.stringify(published).includes('Private guardian'), false);
  assert.equal(JSON.stringify(published).includes('Private story approver'), false);
  const { updates: updateRows } = await updates();
  const update = updateRows.find((record) => record.storyId === id);
  assert.equal(update.title, story.title);
  assert.equal(update.coverImage.url, photoRoute);
  assert.equal(JSON.stringify(update).includes('Private guardian'), false);
  assert.deepEqual(updateRows.map((record) => record.publishedAt), updateRows.map((record) => record.publishedAt).sort().reverse());
  assert.equal((await updates('?includePosts=0')).updates.some((record) => record.storyId === id), false);
  const image = await call(photoRoute);
  assert.equal(image.headers.get('cache-control'), 'no-store');
  assert.deepEqual(Buffer.from(await image.arrayBuffer()), bytes);
  assert.equal((await call(path + '/draft', 'story-admin', 'PUT', { revision: 3, story: { ...story, body: 'Private revision' } })).status, 200);
  assert.equal((await feed()).stories.find((record) => record.id === id).post.body, 'Initial story');
  assert.equal((await call(path + '/photos/' + photoId + '/withdraw', 'story-admin', 'POST', { revision: 4 })).status, 200);
  assert.equal((await call(photoRoute)).status, 404);
  assert.deepEqual((await feed()).stories.find((record) => record.id === id).post.images, []);
  assert.deepEqual((await (await call(path + '/draft', 'story-admin')).json()).story.images, []);
  assert.equal((await call(path, 'story-admin', 'DELETE', { revision: 5, withdrawal: true })).status, 200);
  assert.equal((await feed()).stories.some((record) => record.id === id), false);
  assert.equal((await updates()).updates.some((record) => record.storyId === id), false);
  assert.equal((await call(path + '/publish', 'story-admin', 'POST', { revision: 5 })).status, 409);
  const audit = await pool.query(`
    SELECT event->>'action' AS action FROM staff_audit_event
    WHERE event->>'targetId'=$1 ORDER BY occurred_at
  `, [id]);
  assert.equal(audit.rows.filter(({ action }) => action === 'website.story_published').length, 1);
  assert.equal(audit.rows.some(({ action }) => action === 'website.story_photo_consent_withdrawn'), true);
  assert.equal(audit.rows.some(({ action }) => action === 'website.story_consent_withdrawn'), true);

  const businessId = randomUUID();
  const problemId = randomUUID();
  const business = { title: 'Local business update', body: 'A sample update.', destination: 'business', consent, images: [] };
  const problem = { title: 'Offline field notes challenge', body: 'Design an offline workflow.', destination: 'university', consent, images: [] };
  const rubric = 'Works offline: 40%\nAccessible on low-cost phones: 35%\nPractical handoff: 25%';
  assert.equal((await call(api + '/' + businessId + '/draft', 'story-editor', 'PUT', { story: business })).status, 201);
  assert.equal((await call(api + '/' + problemId + '/draft', 'story-editor', 'PUT', { story: problem })).status, 201);
  const queued = (await (await call(api, 'story-admin')).json()).stories;
  assert.equal(queued.find(({ id }) => id === businessId).draft.value.destination, 'business');
  assert.equal(queued.find(({ id }) => id === problemId).draft.value.destination, 'university');
  assert.equal((await feed()).stories.some(({ id }) => [businessId, problemId].includes(id)), false);
  assert.equal((await call(api + '/' + businessId + '/publish', 'story-editor', 'POST', { revision: 1 })).status, 403);
  assert.equal((await call(api + '/' + businessId + '/draft', 'story-admin', 'PUT', {
    revision: 1, story: { ...business, destination: 'blog' },
  })).status, 400);
  assert.equal((await call(api + '/' + businessId + '/publish', 'story-admin', 'POST', { revision: 1 })).status, 200);
  assert.equal((await call(api + '/' + problemId + '/publish', 'story-admin', 'POST', { revision: 1 })).status, 400);
  assert.equal((await call(api + '/' + problemId + '/draft', 'story-editor', 'PUT', {
    revision: 1, story: { ...problem, rubric },
  })).status, 200);
  assert.equal((await call(api + '/' + problemId + '/publish', 'story-admin', 'POST', { revision: 2 })).status, 200);
  const publicPosts = (await feed()).stories;
  assert.equal(publicPosts.find(({ id }) => id === businessId).post.destination, 'business');
  assert.equal(publicPosts.find(({ id }) => id === problemId).post.rubric, rubric);

  const third = { id: randomUUID(), revision: 1 };
  const fourth = { id: randomUUID(), revision: 1 };
  const pendingBody = { ...business, body: 'Changed text awaiting review' };
  assert.equal((await call(api + '/' + businessId + '/draft', 'story-admin', 'PUT', { revision: 2, story: pendingBody })).status, 200);
  assert.equal((await call(api + '/' + third.id + '/draft', 'story-editor', 'PUT', { story: business })).status, 201);
  assert.equal((await call(api + '/' + fourth.id + '/draft', 'story-editor', 'PUT', { story: { ...problem, rubric } })).status, 201);
  const review = (actor, selected, approve) => call(api + '/review-drafts', actor, 'POST', { selected, approve });
  assert.equal((await review('story-editor', [third], true)).status, 403);
  assert.equal((await review('story-admin', [], true)).status, 400);
  assert.equal((await review('story-admin', [third, { ...fourth, revision: 2 }], true)).status, 409);
  assert.equal((await feed()).stories.some(({ id }) => id === third.id), false);
  assert.equal((await review('story-admin', [third, fourth], true)).status, 200);
  assert.equal((await feed()).stories.filter(({ id }) => [third.id, fourth.id].includes(id)).length, 2);
  assert.equal((await review('story-admin', [{ id: businessId, revision: 3 }], false)).status, 200);
  assert.equal((await feed()).stories.find(({ id }) => id === businessId).post.body, business.body);
  assert.equal((await call(api + '/' + businessId + '/draft', 'story-admin')).status, 404);
  const ownDraftId = randomUUID();
  assert.equal((await call(api + '/' + ownDraftId + '/draft', 'story-editor', 'PUT', { story: business })).status, 201);
  assert.equal((await call(api + '/' + ownDraftId, 'story-other', 'DELETE', { revision: 1 })).status, 404);
  assert.equal((await call(api + '/' + ownDraftId, 'story-editor', 'DELETE', { revision: 1 })).status, 200);
  assert.equal((await call(api + '/' + third.id, 'story-editor', 'DELETE', { revision: 2 })).status, 404);
});
