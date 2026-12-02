import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';
import pg from 'pg';
import { createApp } from '../index.js';
import { setVerifiedStaff } from '../lib/staff-access.js';

const connectionString = process.env.INTEX_SITE_CONTENT_TEST_DATABASE_URL;
test('website drafts stay private and only a current admin revision reaches the public site', {
  skip: !connectionString && 'Set INTEX_SITE_CONTENT_TEST_DATABASE_URL to a migrated disposable database with test-staff.',
}, async (t) => {
  const url = new URL(connectionString);
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
  const pool = new pg.Pool({ connectionString });
  let role;
  const server = createApp({ websiteContent: { pool, verifyStaff(_req, res, next) {
    if (role) setVerifiedStaff(res, { staffId: 'test-staff', role, sessionActive: true, mfaComplete: true });
    next();
  } } }).listen(0, '127.0.0.1');
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
  });
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port + '/api';
  const route = base + '/admin/site-content';
  const publicView = () => fetch(base + '/public/site-content').then((response) => response.json());
  const write = (method, path, data) => fetch(route + path, {
    method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
  });
  const field = 'home.home-hero.2';
  const aboutHeading = 'about.title-card.heading';
  const content = {
    [field]: 'Publication rehearsal ' + randomUUID(),
    [aboutHeading]: 'New About headline\nSecond line',
    'about.title-card.link-destination': '/about#education',
    'work.business.cafe.employees': '4',
  };
  assert.equal((await fetch(route)).status, 401);
  role = 'editor';
  assert.equal((await write('PUT', '/drafts', { revision: 1, changes: content })).status, 403);
  role = 'admin';
  const before = await fetch(route).then((res) => res.json());
  assert.equal((await write('PUT', '/drafts', { revision: before.revision, changes: {
    'home.home-hero.5': '//example.test',
  } })).status, 400);
  assert.equal((await write('PUT', '/drafts', { revision: before.revision, changes: { 'unknown.field': 'text' } })).status, 400);
  const draft = await write('PUT', '/drafts', { revision: before.revision, changes: content });
  assert.equal(draft.status, 200);
  const { revision } = await draft.json();
  const publicDraftCheck = (await publicView()).changes;
  assert.notEqual(publicDraftCheck[field], content[field]);
  assert.notEqual(publicDraftCheck[aboutHeading], content[aboutHeading]);
  assert.deepEqual((await fetch(route).then((res) => res.json())).drafts, content);
  assert.equal((await write('POST', '/publish', { revision: before.revision })).status, 409);
  role = 'editor';
  assert.equal((await write('POST', '/publish', { revision })).status, 403);
  role = 'admin';
  assert.equal((await write('POST', '/publish', { revision })).status, 200);
  assert.deepEqual((await publicView()).changes, content);
  assert.deepEqual((await fetch(route).then((res) => res.json())).drafts, {});
  const result = await pool.query("SELECT event->>'actorId' AS actor FROM staff_audit_event WHERE event->>'action' = 'website.pages_published'");
  assert.ok(result.rows.some((row) => row.actor === 'test-staff'));
});
