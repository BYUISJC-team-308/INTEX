import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import pg from 'pg';
import { createApp } from '../index.js';
import { createRuntimeAppOptions } from '../lib/runtime-config.js';
import { staffSessionCookie, staffSessionCsrfToken } from '../lib/staff-session.js';
import { editablePublicContent } from '../lib/website-fields.js';

const connectionString = process.env.INTEX_SITE_CONTENT_TEST_DATABASE_URL;
const route = '/api/admin/site-content';
const publicRoute = '/api/public/site-content';
const headline = 'home.home-hero.2';
const aboutHeading = 'about.title-card.heading';
const aboutLink = 'about.title-card.link-destination';
const aboutPhoto = 'about.title-card.approved-photo';
const businessSummary = 'businesses.profile.cafe-shave-ice.summary';
const retired = 'about.mission-goals.2';

async function listen(options) {
  const server = createApp(options).listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    fetch: (path, init) => fetch('http://127.0.0.1:' + server.address().port + path, init),
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

test('disabled page content returns uncached defaults and keeps admin routes closed', async (t) => {
  const app = await listen(createRuntimeAppOptions({}));
  t.after(app.close);
  const response = await app.fetch(publicRoute);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), { changes: {} });
  assert.equal((await app.fetch(route)).status, 503);
});

test('configured runtime saves all editable fields privately and serves only durable publications', {
  skip: !connectionString && 'Set INTEX_SITE_CONTENT_TEST_DATABASE_URL to a fresh, migrated disposable database.',
}, async (t) => {
  const url = new URL(connectionString);
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
  const env = {
    INTEX_ENABLE_STAFF_AUTH: 'true',
    INTEX_ENABLE_WEBSITE_CONTENT: 'true',
    STAFF_SESSION_ORIGIN: 'https://intex.test',
    STAFF_CSRF_SECRET: 'test-only-secret'.repeat(3),
    COGNITO_USER_POOL_ID: 'us-west-2_TestPool',
    COGNITO_CLIENT_ID: 'rehearsalclient',
    COGNITO_DOMAIN: 'rehearsal.auth.us-west-2.amazoncognito.com',
    COGNITO_REDIRECT_URI: 'https://intex.test/api/auth/callback',
  };
  let pool;
  let options;
  let app;
  async function start() {
    pool = new pg.Pool({ connectionString });
    options = createRuntimeAppOptions(env, { getDatabase: () => pool });
    app = await listen(options);
  }
  async function stop() {
    await app.close();
    await pool.end();
  }
  await start();
  t.after(stop);

  const { rows: [admin] } = await pool.query(`
    INSERT INTO staff_user (staff_email, staff_name, staff_role, auth_subject, access_role)
    VALUES ('pages-admin@example.test', 'Page Admin', 'Fixture', 'pages-admin', 'admin'),
           ('pages-editor@example.test', 'Page Editor', 'Fixture', 'pages-editor', 'editor')
    RETURNING staff_user_id
  `);
  const previousCopy = { 'home.home-hero.1': 'Existing publication', 'home.home-intro.3': 'Previously published introduction.' };
  const existing = { ...previousCopy, [retired]: 'Retired publication' };
  await pool.query(`
    INSERT INTO website_page_publication (field_id, field_value, published_by_staff_id)
    SELECT key, value, $2 FROM jsonb_each_text($1)
  `, [existing, admin.staff_user_id]);
  await pool.query('INSERT INTO website_page_draft (field_id, field_value, edited_by_staff_id) VALUES ($1,$2,$3)',
    [retired, 'Retired draft', admin.staff_user_id]);
  await pool.query(readFileSync(new URL('../../db/migrations/029_website_page_versions.sql', import.meta.url), 'utf8'));
  async function session(subject) {
    const token = await options.staffAuth.sessionStore.issue({ subject, sessionActive: true, mfaComplete: true });
    return {
      Cookie: staffSessionCookie(token).split(';')[0],
      Origin: env.STAFF_SESSION_ORIGIN,
      'X-CSRF-Token': staffSessionCsrfToken(token, env.STAFF_CSRF_SECRET),
    };
  }
  const adminSession = await session('pages-admin');
  const editorSession = await session('pages-editor');
  const send = (method, path, data, sessionHeaders = adminSession) => app.fetch(route + path, {
    method, headers: { ...sessionHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify(data),
  });
  const read = async () => {
    const response = await send('GET', '');
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    return response.json();
  };
  const publicView = async () => {
    const response = await app.fetch(publicRoute);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    return (await response.json()).changes;
  };
  const fields = Object.values(editablePublicContent).flatMap((groups) => Object.values(groups).flat());
  const content = Object.fromEntries(fields.filter(({ kind }) => kind !== 'photo').map(({ id, kind }) => [
    id, { link: '/contact?rehearsal=1', date: '2026-11-30', count: '4' }[kind] ?? 'Local rehearsal ' + id,
  ]));
  content[aboutHeading] = 'New About headline\nSecond line';
  content[aboutLink] = '/about#education';
  content[aboutPhoto] = '/assets/about/islands.webp';
  content['home.home-intro.body'] = '**New introduction**\n\n- Education\n- Clean water';
  assert.equal((await send('GET', '', undefined, {})).status, 401);
  const before = await read();
  assert.deepEqual(before.drafts, {});
  assert.deepEqual(before.versions.map(({ id }) => id), [before.revision]);
  assert.equal((await send('PUT', '/drafts', { revision: before.revision, changes: content }, editorSession)).status, 403);
  assert.equal((await send('PUT', '/drafts', { revision: before.revision, changes: content }, { Cookie: adminSession.Cookie })).status, 401);
  for (const changes of [
    { 'home.home-hero.5': '//example.test' }, { [retired]: 'Hidden field' }, { 'home.home-hero.8': '/photo.png' },
    { [aboutPhoto]: 'https://example.test/unreviewed.png' },
  ]) {
    assert.equal((await send('PUT', '/drafts', { revision: before.revision, changes })).status, 400);
  }

  const draft = await send('PUT', '/drafts', { revision: before.revision, changes: content });
  assert.equal(draft.status, 200);
  const { revision } = await draft.json();
  assert.deepEqual((await read()).drafts, content);
  assert.deepEqual(await publicView(), previousCopy);
  assert.equal((await publicView())[aboutHeading], undefined);
  await stop();
  await start();
  assert.deepEqual((await read()).drafts, content);
  assert.equal((await publicView())[headline], undefined);
  assert.equal((await send('POST', '/publish', { revision: before.revision })).status, 409);
  assert.equal((await send('POST', '/publish', { revision }, editorSession)).status, 403);
  assert.equal((await send('POST', '/publish', { revision })).status, 200);
  assert.deepEqual((await read()).drafts, {});
  const firstPublication = { ...previousCopy, ...content };
  assert.deepEqual(await publicView(), firstPublication);

  const next = await read();
  const changed = { [businessSummary]: 'Updated fictional pilot summary', [aboutPhoto]: '' };
  assert.equal((await send('PUT', '/drafts', { revision: next.revision, changes: changed })).status, 200);
  assert.equal((await send('POST', '/publish', { revision: next.revision + 1 })).status, 200);
  const published = { ...firstPublication, ...changed };
  assert.deepEqual(await publicView(), published);
  const versionId = next.revision;
  assert.equal((await send('GET', `/versions/${versionId}`, undefined, {})).status, 401);
  assert.equal((await send('GET', `/versions/${versionId}`, undefined, editorSession)).status, 403);
  assert.deepEqual(await (await send('GET', `/versions/${versionId}`)).json(), { changes: firstPublication });
  assert.equal((await send('PUT', '/drafts', { revision: next.revision + 2, changes: { [headline]: 'Next draft' } })).status, 200);
  assert.equal((await send('POST', '/restore', { revision: next.revision + 3, versionId })).status, 409);
  assert.deepEqual(await publicView(), published);
  assert.equal((await send('DELETE', '/drafts', { revision: next.revision + 3 })).status, 200);
  await stop();
  await start();
  assert.deepEqual(await publicView(), published);
  assert.deepEqual((await read()).drafts, {});
  const ready = await read();
  assert.equal((await send('POST', '/restore', { revision: ready.revision, versionId }, editorSession)).status, 403);
  assert.equal((await send('POST', '/restore', { revision: ready.revision - 1, versionId })).status, 409);
  assert.equal((await send('POST', '/restore', { revision: ready.revision, versionId: before.revision })).status, 200);
  assert.deepEqual(await publicView(), previousCopy);
  assert.deepEqual((await read()).versions.map(({ id, restoredFrom }) => [id, restoredFrom]), [
    [ready.revision + 1, before.revision], [next.revision + 2, null], [versionId, null], [before.revision, null],
  ]);
  const restoredAudit = await pool.query("SELECT count(*)::integer AS count FROM staff_audit_event WHERE event->>'action' = 'website.pages_restored'");
  assert.equal(restoredAudit.rows[0].count, 1);
  assert.equal((await pool.query('SELECT field_value FROM website_page_draft WHERE field_id=$1', [retired])).rows[0].field_value, 'Retired draft');
  assert.equal((await pool.query('SELECT field_value FROM website_page_publication WHERE field_id=$1', [retired])).rows[0].field_value, existing[retired]);
  const result = await pool.query("SELECT event->>'actorId' AS actor FROM staff_audit_event WHERE event->>'action' = 'website.pages_published'");
  assert.deepEqual(result.rows, [{ actor: 'pages-admin' }, { actor: 'pages-admin' }]);

  await pool.query(readFileSync(new URL('../../db/migrations/035_named_website_page_drafts.sql', import.meta.url), 'utf8'));
  const photoId = 'work.water.13';
  const photoValue = 'data:image/jpeg;base64,/9j/2Q==';
  const photo = { name: 'Water photo', page: 'work', section: 'water', changes: { [photoId]: { value: photoValue } } };
  const queue = async (submission) => {
    const current = await read();
    return send('POST', '/drafts', { ...submission, revision: current.revision });
  };
  assert.equal((await queue({ ...photo, name: ' ' })).status, 400);
  assert.equal((await queue(photo)).status, 400);
  const photoWithPermission = { ...photo, changes: { [photoId]: {
    value: photoValue, permission: { person: 'Fixture asset', giver: 'Fixture author', date: '2026-01-01', isMinor: false, guardianConfirmed: false },
  } } };
  assert.equal((await queue(photoWithPermission)).status, 200);
  const homeDraft = { name: 'Home refresh', page: 'home', section: 'home-hero', changes: { [headline]: { value: 'Named homepage headline' } } };
  assert.equal((await queue(homeDraft)).status, 200);
  assert.equal((await queue({ ...homeDraft, name: 'Alternative headline', changes: { [headline]: { value: 'Another headline' } } })).status, 200);
  const queued = await read();
  assert.deepEqual(queued.namedDrafts.map(({ name }) => name), ['Water photo', 'Home refresh', 'Alternative headline']);
  assert.equal((await publicView())[photoId], undefined);
  const [imageDraft, headlineDraft, alternative] = queued.namedDrafts;
  const selected = { ids: [imageDraft.id, headlineDraft.id], approve: true, revision: queued.revision };
  assert.equal((await send('POST', '/review-drafts', selected, editorSession)).status, 403);
  assert.equal((await send('POST', '/review-drafts', { ...selected, ids: [] })).status, 400);
  assert.equal((await send('POST', '/review-drafts', { ...selected, ids: [headlineDraft.id, alternative.id] })).status, 409);
  assert.equal((await send('POST', '/review-drafts', selected)).status, 200);
  assert.deepEqual((await read()).namedDrafts.map(({ name }) => name), ['Alternative headline']);
  assert.equal((await publicView())[photoId], photoValue);
  assert.equal((await publicView())[headline], 'Named homepage headline');
  const afterApproval = await read();
  assert.equal((await send('POST', '/photos/withdraw', { revision: afterApproval.revision, fieldId: photoId, value: photoValue })).status, 200);
  assert.equal((await publicView())[photoId], undefined);
  assert.ok((await pool.query('SELECT revoked_at FROM website_page_image_permission')).rows[0].revoked_at);
  const oldVersion = await (await send('GET', `/versions/${afterApproval.revision}`)).json();
  assert.equal(oldVersion.changes[photoId], undefined);
});
