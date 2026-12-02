import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import pg from 'pg';
import { createApp } from '../index.js';
import { setVerifiedStaff } from '../lib/staff-access.js';

const connectionString = process.env.INTEX_REVIEW_TEST_DATABASE_URL;

test('verified staff review real PostgreSQL reports and only consent-safe visits count', {
  skip: !connectionString && 'Set INTEX_REVIEW_TEST_DATABASE_URL to a disposable local PostgreSQL database.',
}, async (t) => {
  const databaseUrl = new URL(connectionString);
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(databaseUrl.hostname));
  const db = new pg.Client({ connectionString });
  await db.connect();
  t.after(() => db.end());
  await db.query(`
    CREATE TEMP TABLE project_or_business (project_id integer PRIMARY KEY, project_name text);
    CREATE TEMP TABLE field_entry (
      field_entry_id integer PRIMARY KEY, project_id integer, entry_date date, entry_type text,
      note text, recorded_at timestamptz DEFAULT now(), review_status text
    );
    CREATE TEMP TABLE entry_photo (photo_id integer PRIMARY KEY, field_entry_id integer);
    CREATE TEMP TABLE entry_person_consent (
      field_entry_id integer NOT NULL, photo_id integer, person_name text NOT NULL,
      consent_recorded boolean NOT NULL, withdrawn_at timestamptz,
      CONSTRAINT uq_entry_person_consent UNIQUE (field_entry_id, person_name)
    );
    INSERT INTO project_or_business VALUES (1, 'Sample clinic visit');
    INSERT INTO field_entry (field_entry_id, project_id, entry_date, entry_type, note, review_status)
    SELECT id, 1, DATE '2026-11-30', 'visit', 'Private fixture note', 'pending'
    FROM generate_series(1, 4) id;
    INSERT INTO entry_photo VALUES (10, 1), (11, 1), (30, 3);
  `);
  await db.query(await readFile(new URL('../../db/migrations/001_photo_consent_scope.sql', import.meta.url), 'utf8'));
  // The production review migration references permanent tables. Keep fixtures entirely session-local.
  await db.query((await readFile(new URL('../../db/migrations/002_field_entry_review.sql', import.meta.url), 'utf8'))
    .replace('CREATE TABLE', 'CREATE TEMP TABLE'));
  await db.query(`
    INSERT INTO entry_person_consent VALUES (1, NULL, 'Sample', true, NULL),
      (1, 10, 'Sample', true, NULL), (1, 11, 'Sample', true, NULL)
  `);
  await assert.rejects(db.query("INSERT INTO entry_person_consent VALUES (1, 10, 'Sample', true, NULL)"), { code: '23505' });
  await assert.rejects(db.query("INSERT INTO entry_person_consent VALUES (1, NULL, 'Sample', true, NULL)"), { code: '23505' });

  let role;
  const app = createApp({ fieldReview: {
    pool: db,
    verifyStaff(_req, res, next) {
      if (role) setVerifiedStaff(res, { staffId: 'fixture-user', role, sessionActive: true, mfaComplete: true });
      next();
    },
  } });
  const server = app.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  const queue = () => fetch(base + '/api/admin/reports');
  const review = (id, decision) => fetch(base + '/api/admin/reports/' + id + '/review', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ decision }),
  });
  const overview = () => fetch(base + '/api/public/overview').then((response) => response.json());

  assert.equal((await queue()).status, 401);
  assert.equal((await review(1, 'approved')).status, 401);
  role = 'editor';
  const editorResponse = await queue();
  assert.equal(editorResponse.headers.get('cache-control'), 'no-store');
  assert.equal((await editorResponse.json()).pending, 4);
  assert.equal((await review(1, 'approved')).status, 403);
  assert.deepEqual((await overview()).metrics, []);

  role = 'admin';
  assert.equal((await review(1, 'approved')).status, 200);
  assert.equal((await review(2, 'rejected')).status, 200);
  assert.equal((await review(3, 'approved')).status, 200);
  assert.equal((await review(1, 'rejected')).status, 409);
  assert.equal((await queue().then((response) => response.json())).pending, 1);
  const published = await overview();
  assert.equal(published.metrics[0].value, 1);
  assert.doesNotMatch(JSON.stringify(published), /Private fixture note|Sample clinic|fixture-user/);
  const { rows } = await db.query('SELECT reviewer_subject FROM field_entry_review ORDER BY field_entry_id');
  assert.deepEqual(rows.map((row) => row.reviewer_subject), ['fixture-user', 'fixture-user', 'fixture-user']);
  await db.query('UPDATE entry_person_consent SET withdrawn_at = now() WHERE photo_id = 11');
  assert.deepEqual((await overview()).metrics, []);
});
