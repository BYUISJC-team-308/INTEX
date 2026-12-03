import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import express from 'express';
import { setVerifiedStaff } from '../lib/staff-access.js';
import { createCrmRouter } from './crm.js';

test('CRM writes commit their audit event with the mutation and deny viewers', async (t) => {
  const statements = [];
  let role = 'editor';
  let failAudit = false;
  let alreadyResponded = false;
  const client = {
    async query(sql, values) {
      statements.push({ sql, values });
      if (sql.startsWith('INSERT INTO staff_audit_event') && failAudit) throw new Error('audit unavailable');
      if (sql.includes('UPDATE inquiry') && alreadyResponded) return { rowCount: 0, rows: [] };
      return { rowCount: 1, rows: [{ revision: 2 }] };
    },
    release() {},
  };
  const app = express();
  app.use(express.json());
  app.use('/crm', createCrmRouter({ connect: async () => client, query: async (sql, values) => {
    statements.push({ sql, values });
    return { rowCount: 1, rows: [{ '?column?': 1 }] };
  } }, (_req, res, next) => {
    setVerifiedStaff(res, { staffId: 'test-staff', role, sessionActive: true, mfaComplete: true });
    next();
  }));
  app.use((_error, _req, res, _next) => res.status(503).json({ error: 'write_unavailable' }));
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}/crm`;
  const cases = [
    ['PATCH', '/contacts/4', { ownerId: null, revision: 1, status: 'New' }, 'crm.contact_update', '4'],
    ['POST', '/contacts/4/notes', { text: 'Fictional note' }, 'crm.note_create', '4'],
    ['POST', '/contacts/4/note-drafts', { text: 'Fictional draft' }, 'crm.note_draft_create', '4'],
    ['PATCH', '/contacts/4/note-drafts/7', { version: '1', text: 'Updated draft' }, 'crm.note_draft_update', '7'],
    ['DELETE', '/contacts/4/note-drafts/7', { version: '1' }, 'crm.note_draft_discard', '7'],
    ['POST', '/contacts/4/note-drafts/7/approve', { version: '1' }, 'crm.note_draft_approve', '4'],
    ['POST', '/contacts/4/additional-contacts', { name: 'Fictional person' }, 'crm.additional_contact_create', '4'],
    ['POST', '/contacts/4/inquiries/8/responded', { channel: 'email' }, 'crm.inquiry_responded', '8'],
  ];
  const call = (method, path, body) => fetch(base + path, {
    method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });

  for (const [method, path, body, action, targetId] of cases) {
    role = action === 'crm.note_draft_approve' ? 'admin' : 'editor';
    statements.length = 0;
    assert.ok((await call(method, path, body)).ok, action);
    assert.equal(statements[0].sql, 'BEGIN');
    assert.equal(statements.at(-1).sql, 'COMMIT');
    const audit = statements.find(({ sql }) => sql.startsWith('INSERT INTO staff_audit_event'));
    assert.ok(audit, action);
    assert.equal(audit.values[2].action, action);
    assert.equal(audit.values[2].targetId, targetId);
    assert.equal(audit.values[2].actorId, 'test-staff');
  }

  alreadyResponded = true;
  statements.length = 0;
  assert.equal((await call('POST', '/contacts/4/inquiries/8/responded', { channel: 'phone' })).status, 204);
  assert.ok(!statements.some(({ sql }) => sql.startsWith('INSERT INTO staff_audit_event')));
  alreadyResponded = false;

  role = 'viewer';
  statements.length = 0;
  assert.equal((await call('POST', '/contacts/4/notes', { text: 'Denied' })).status, 403);
  assert.equal(statements.length, 0);

  role = 'editor';
  failAudit = true;
  statements.length = 0;
  assert.equal((await call('PATCH', '/contacts/4/note-drafts/7', { version: '1', text: 'Rollback' })).status, 503);
  assert.equal(statements.at(-1).sql, 'ROLLBACK');
  assert.ok(!statements.some(({ sql }) => sql === 'COMMIT'));
});
