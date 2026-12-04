import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';
import pg from 'pg';
import { createApp } from '../index.js';
import { setVerifiedStaff } from '../lib/staff-access.js';
import { reportSchemaVersion } from '../lib/report-fields.mjs';

const connectionString = process.env.INTEX_ANDROID_REVIEW_TEST_DATABASE_URL;

test('two Android edit requests based on one revision preserve both versions and replay safely', {
  skip: !connectionString && 'Use a disposable local PostgreSQL database with migrations through 038.',
}, async t => {
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(connectionString).hostname));
  const pool = new pg.Pool({ connectionString });
  const id = randomUUID();
  const owner = 'owner-' + id;
  const other = 'other-' + id;
  await pool.query(`
    INSERT INTO staff_user (staff_email, staff_name, staff_role, auth_subject, access_role)
    VALUES ($1, 'Field Recorder', 'Field Officer', $2, 'editor'),
           ($3, 'Other Recorder', 'Field Officer', $4, 'editor')
  `, [owner + '@example.test', owner, other + '@example.test', other]);
  const server = createApp({
    fieldReview: { pool, verifyStaff(_req, res, next) {
      setVerifiedStaff(res, { staffId: owner, role: 'admin', sessionActive: true, mfaComplete: true });
      next();
    } },
    mobileReports: { pool, verifyIdentity: async req => {
      const subject = req.get('X-Test-Staff');
      return subject ? { subject, sessionActive: true, mfaComplete: true } : null;
    } },
  }).listen(0, '127.0.0.1');
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    await pool.end();
  });
  await once(server, 'listening');
  const request = async (path, { method = 'GET', body, account = owner } = {}) => {
    const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + path, {
      method, headers: { 'Content-Type': 'application/json', 'X-Test-Staff': account },
      body: JSON.stringify(body),
    });
    return { status: response.status, body: await response.json() };
  };
  const path = 'field/reports/' + id + '/edit';
  const base = { id, ownerId: owner, project: 'S11 synthetic visit', community: 'Demo', visitDate: '2026-12-03',
    pillar: 'Education', entryType: 'Visit', createdAt: Date.now(), photoCount: 0,
    payload: { schemaVersion: reportSchemaVersion, notes: 'Original note', coordinates: { latitude: -9.4, longitude: 160 } } };
  assert.equal((await request('field/reports', { method: 'POST', body: base })).status, 201);
  assert.equal((await request(path, { account: other })).status, 404);
  assert.equal((await request(path, { account: '' })).status, 401);
  const first = await request(path);
  const second = await request(path);
  assert.deepEqual(first, second);
  assert.equal(first.body.revision, 1);
  assert.equal(first.body.fields.coordinates, undefined);
  const edit = (snapshot, notes) => ({ method: 'PATCH',
    body: { operationId: randomUUID(), baseRevision: snapshot.body.revision, fields: { ...snapshot.body.fields, notes } } });
  const firstEdit = edit(first, 'First device note');
  const secondEdit = edit(second, 'Second device note');
  const saved = await request(path, firstEdit);
  assert.deepEqual(saved, { status: 200, body: { revision: 2 } });
  const conflicting = await request(path, secondEdit);
  assert.equal(conflicting.status, 409);
  assert.equal(conflicting.body.error, 'report_edit_conflict');
  assert.deepEqual(await request(path, secondEdit), conflicting);
  assert.deepEqual(await request(path, firstEdit), saved);

  const queue = await request('admin/reports/mobile/conflicts');
  const versions = queue.body.conflicts.filter(conflict => conflict.reportId === id);
  assert.equal(versions.length, 1);
  assert.equal(versions[0].existingNotes, 'First device note');
  assert.equal(versions[0].incomingNotes, 'Second device note');
  const resolution = await request('admin/reports/mobile/conflicts/' + conflicting.body.conflictId + '/resolve', {
    method: 'POST', body: { choice: 'use_incoming' },
  });
  assert.equal(resolution.body.status, 'resolved_incoming', JSON.stringify(resolution));
  const refreshed = await request(path + '?operationId=' + secondEdit.body.operationId);
  assert.equal(refreshed.body.conflictStatus, 'resolved_incoming');
  assert.equal(refreshed.body.revision, 3);
  assert.equal(refreshed.body.fields.notes, 'Second device note');
  assert.deepEqual(await request(path, firstEdit), saved);
  assert.deepEqual(await request(path, secondEdit), conflicting);
  const { rows: [persisted] } = await pool.query('SELECT payload FROM mobile_field_reports WHERE id = $1', [id]);
  assert.deepEqual(persisted.payload.coordinates, base.payload.coordinates);
});
