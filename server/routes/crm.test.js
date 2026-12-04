import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import pg from 'pg';
import { createApp } from '../index.js';
import { createPostgresInquiryRateLimiter } from '../lib/inquiry-rate-limit.js';
import { setVerifiedStaff } from '../lib/staff-access.js';

const connectionString = process.env.INTEX_CRM_TEST_DATABASE_URL;

test('PostgreSQL links normalized repeat emails and keeps inquiry records private', {
  skip: !connectionString && 'Set INTEX_CRM_TEST_DATABASE_URL to a disposable local database with CRM fixtures and migrations through 030.',
}, async (t) => {
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(connectionString).hostname));
  const pool = new pg.Pool({ connectionString });
  await pool.query(readFileSync(new URL('../../db/migrations/011_inquiry_rate_attempts.sql', import.meta.url), 'utf8'));
  await pool.query(readFileSync(new URL('../../db/migrations/036_crm_workflow.sql', import.meta.url), 'utf8'));
  let testRole;
  let testActor = 'test-staff';
  const peer = 'crm-peer-' + randomUUID();
  const reviewer = 'crm-admin-' + randomUUID();
  for (const actor of [peer, reviewer]) {
    await pool.query('INSERT INTO staff_user (staff_email, staff_name, staff_role, auth_subject) VALUES ($1,$2,$3,$2)',
      [actor + '@example.test', actor, 'Field Officer']);
  }
  const app = createApp({ crm: {
    pool, intakeEnabled: true,
    rateLimiter: createPostgresInquiryRateLimiter(pool, { secret: randomBytes(32), maxGlobal: 1_000, maxContact: 1_000 }),
    verifyStaff(_req, res, next) {
      if (testRole) setVerifiedStaff(res, { staffId: testActor, role: testRole, sessionActive: true, mfaComplete: true });
      next();
    },
  } });
  const server = app.listen(0, '127.0.0.1');
  t.after(async () => {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await pool.end();
  });
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  const email = 'sample+' + randomUUID() + '@example.org';
  const key = randomUUID();
  const person = {
    inquiry_type: 'donor', name: 'Sample Donor', email: ' ' + email.toUpperCase() + ' ',
    phone: '555-0100', country: 'United States', state_province: 'Utah',
    pillars: ['education'], support_types: ['funding'], giving_range: 'exploring',
    message: 'A sample question about sponsoring school supplies.',
    consent_contact: true, newsletter_opt_in: false, source_page: '/contact', website_url: '',
  };
  const submit = (payload, id = randomUUID()) => fetch(base + '/api/inquiries', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': id },
    body: JSON.stringify(payload),
  });
  const staff = () => fetch(base + '/api/admin/crm/contacts');
  const call = (method, path, body) => fetch(base + '/api/admin/crm' + path, {
    method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  assert.deepEqual(await fetch(base + '/api/inquiries/status').then((res) => res.json()), { available: true });
  assert.equal((await submit({ ...person, consent_contact: false })).status, 400);
  assert.equal((await submit({ ...person, website_url: 'filled-honeypot' })).status, 400);
  const replies = await Promise.all([submit(person, key), submit({ ...person, email }, key)]);
  assert.deepEqual(replies.map((res) => res.status).sort(), [200, 201]);
  for (const reply of replies) assert.deepEqual(await reply.json(), { received: true });
  assert.equal((await submit({ ...person, email: 'changed+' + email, message: 'Changed request' }, key)).status, 409);
  assert.equal((await submit({
    ...person, email, name: 'Different input', message: 'Follow-up from the same address.', newsletter_opt_in: true,
  })).status, 201);

  const { rows } = await pool.query(`
    SELECT s.supporter_id, s.full_name, s.newsletter_opt_in, i.message, i.newsletter_requested, d.giving_range,
      p.pillar_name, st.support_type_name
    FROM supporter s JOIN inquiry i USING (supporter_id)
    JOIN inquiry_donor_detail d USING (inquiry_id)
    JOIN inquiry_pillar ip USING (inquiry_id) JOIN pillar p USING (pillar_id)
    JOIN inquiry_support_type ist USING (inquiry_id) JOIN support_type st USING (support_type_id)
    WHERE s.email = $1 ORDER BY i.inquiry_id
  `, [email]);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].supporter_id, rows[1].supporter_id);
  assert.deepEqual(rows.map((row) => row.message), [person.message, 'Follow-up from the same address.']);
  assert.deepEqual(rows.map((row) => row.newsletter_requested), [false, true]);
  for (const row of rows) {
    assert.equal(row.full_name, person.name);
    assert.equal(row.newsletter_opt_in, false);
    assert.equal(row.pillar_name, 'Education');
    assert.equal(row.support_type_name, 'funding');
    assert.equal(row.giving_range, 'exploring');
  }
  assert.equal((await staff()).status, 401);
  assert.equal((await call('GET', '/inquiries/new')).status, 401);
  assert.equal((await call('POST', '/contacts/search', { search: email })).status, 401);
  assert.equal((await call('GET', '/inquiries/follow-up')).status, 401);
  assert.equal((await fetch(base + '/api/inquiries')).status, 404);
  testRole = 'editor';
  const response = await staff();
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const { contacts } = await response.json();
  const contact = contacts.find((item) => item.email === email);
  assert.equal(contact.id, rows[0].supporter_id);
  assert.equal(contact.inquiryCount, 2);
  assert.equal(contact.latestMessage, rows[1].message);
  const id = contact.id;
  const dashboard = async () => (await call('GET', '/inquiries/new')).json();
  const before = await dashboard();
  for (let index = 0; index < 6; index += 1) {
    assert.equal((await submit({ ...person, email: `${index}+${email}` })).status, 201);
  }
  const after = await dashboard();
  assert.equal(after.awaiting, before.awaiting + 6);
  assert.equal(after.inquiries.length, 5);

  const search = (fields) => call('POST', '/contacts/search', fields);
  for (const term of ['  SAMPLE DONOR  ', email.toUpperCase()]) {
    const response = await search({ search: term, type: 'donor', pillar: '1' });
    assert.equal(response.status, 200);
    assert.ok((await response.json()).contacts.some((record) => record.id === id));
  }
  for (const query of [{ search: '%' }, { search: email, status: 'Closed' }]) {
    assert.deepEqual(await (await search(query)).json(), { contacts: [], next: null });
  }
  assert.equal((await search({ search: ['unexpected'] })).status, 400);
  assert.equal((await search({ category: 'unexpected' })).status, 400);
  const individual = await search({ search: email, category: 'individuals' }).then((res) => res.json());
  assert.ok(individual.contacts.length > 0);
  assert.ok(individual.contacts.every(({ category }) => category === 'individuals'));
  const investorEmail = 'investor+' + email;
  const universityEmail = 'university+' + email;
  for (const [type, address, category] of [
    ['funder', investorEmail, 'investors'],
    ['university', universityEmail, 'organizations'],
  ]) {
    assert.equal((await submit({
      ...person, email: address, inquiry_type: type, organization_name: 'Sample Organization',
      organization_role: 'Coordinator', university_program: 'Water and sanitation',
    })).status, 201);
    const matching = await search({ search: address, category }).then((res) => res.json());
    assert.equal(matching.contacts[0]?.email, address);
    assert.equal(matching.contacts[0]?.category, category);
    const excluded = await search({ search: address, category: 'individuals' }).then((res) => res.json());
    assert.deepEqual(excluded.contacts, []);
  }
  await pool.query("UPDATE staff_user SET auth_subject = 'test-staff' WHERE staff_user_id = 1");
  await pool.query(`
    UPDATE inquiry SET submitted_at = '2026-11-20 03:00:00+00'
    WHERE supporter_id = $1 AND retry_key = $2
  `, [id, key]);
  const route = '/contacts/' + id;
  const details = async () => (await call('GET', route)).json();
  const first = (await details()).inquiries.find((item) => item.message === person.message);
  assert.equal(first.overdue, true);
  assert.deepEqual(first.pillars, ['Education']);
  assert.deepEqual(first.supportTypes, ['funding']);
  assert.equal(first.givingRange, 'exploring');
  assert.equal(first.universityProgram, null);
  assert.equal(first.sourcePage, '/contact');
  assert.equal(first.contactConsent, true);
  assert.equal(first.newsletterRequested, false);
  assert.equal((await details()).inquiries.find((item) => item.id !== first.id).newsletterRequested, true);
  assert.equal(new Date(first.dueAt).toISOString(), '2026-11-27T03:00:00.000Z');
  const { rows: [weekend] } = await pool.query("SELECT inquiry_due_at('2026-11-20 14:00:00+00') AS due");
  assert.equal(weekend.due.toISOString(), '2026-11-26T14:00:00.000Z');
  assert.equal((await call('POST', route + '/notes', { text: 'Sample internal follow-up' })).status, 201);
  assert.equal((await call('POST', route + '/additional-contacts', { name: 'Sample secondary contact', email: 'SECOND@EXAMPLE.ORG' })).status, 201);
  let revision = contact.revision;
  for (const status of ['Contacted', 'In conversation', 'Partner/Donor', 'Partner', 'Donor', 'Closed', 'New']) {
    const update = await call('PATCH', route, { ownerId: 1, status, revision });
    assert.equal(update.status, 200);
    revision = (await update.json()).revision;
    const updated = (await staff().then((res) => res.json())).contacts.find((row) => row.id === id);
    assert.deepEqual([updated.status, updated.ownerId], [status, 1]);
  }
  assert.equal((await call('PATCH', route, { ownerId: 1, status: 'Closed', revision: contact.revision })).status, 409);
  const detailsAfter = await details();
  assert.equal(detailsAfter.notes[0].text, 'Sample internal follow-up');
  assert.equal(detailsAfter.contacts[0].email, 'second@example.org');
  for (const query of ['type=donor','status=New','pillar=1','owner=1','type=donor&status=New&pillar=1&owner=1']) {
    const result = await call('GET', '/contacts?' + query).then((res) => res.json());
    assert.ok(result.contacts.some((row) => row.id === id), query);
  }
  const filtered = await call('GET', '/contacts?type=donor&status=Closed&pillar=1&owner=1').then((res) => res.json());
  assert.ok(!filtered.contacts.some((row) => row.id === id));
  assert.equal((await call('POST', route + '/inquiries/' + first.id + '/responded', {})).status, 204);
  assert.equal((await details()).inquiries.find((row) => row.id === first.id).overdue, false);
  await t.test('a repeat donor inquiry stays in the queue until staff record a reply', async () => {
    const queue = async (view) => (await call('GET', '/inquiries/follow-up?view=' + view)).json();
    const changed = await call('PATCH', route, { ownerId: null, status: 'Partner/Donor', revision });
    assert.equal(changed.status, 200);
    revision = (await changed.json()).revision;
    const retryKey = randomUUID();
    const message = 'An existing donor has a new question.';
    assert.equal((await submit({ ...person, message }, retryKey)).status, 201);
    assert.equal((await submit({ ...person, email, message }, retryKey)).status, 200);
    const inquiry = (await details()).inquiries.find((row) => row.message === message);
    assert.ok(inquiry);
    assert.equal((await details()).inquiries.filter((row) => row.message === message).length, 1);
    assert.equal((await call('GET', '/inquiries/follow-up?view=unknown')).status, 400);
    assert.equal((await call('GET', '/inquiries/follow-up?type=unknown')).status, 400);
    const typed = await call('GET', '/inquiries/follow-up?type=donor&type=university').then((res) => res.json());
    assert.ok(typed.inquiries.length > 0);
    assert.ok(typed.inquiries.every(({ type }) => ['donor', 'university'].includes(type)));
    const onlyFunder = await call('GET', '/inquiries/follow-up?type=funder').then((res) => res.json());
    assert.ok(onlyFunder.inquiries.some(({ type }) => type === 'funder'));
    assert.ok(onlyFunder.inquiries.every(({ type }) => type === 'funder'));
    assert.equal((await call('GET', '/inquiries/follow-up?offset=bad')).status, 400);
    assert.ok((await queue('unassigned')).inquiries.some((row) => row.id === inquiry.id && row.contactId === id));
    assert.ok((await call('GET', '/inquiries/new').then((res) => res.json())).inquiries.some((row) => row.id === inquiry.id));
    await pool.query("UPDATE inquiry SET submitted_at = '2026-11-21 03:00:00+00' WHERE inquiry_id = $1", [inquiry.id]);
    const assigned = await call('PATCH', route, { ownerId: 1, status: 'Partner/Donor', revision });
    assert.equal(assigned.status, 200);
    revision = (await assigned.json()).revision;
    assert.ok(!(await queue('unassigned')).inquiries.some((row) => row.id === inquiry.id));
    assert.ok((await queue('mine')).inquiries.some((row) => row.id === inquiry.id));
    assert.equal((await call('POST', route + '/notes', { text: 'An internal note about the new question.' })).status, 201);
    const reply = route + '/inquiries/' + inquiry.id + '/responded';
    testRole = 'viewer';
    assert.equal((await call('POST', reply, { channel: 'email' })).status, 403);
    testRole = 'editor';
    assert.equal((await call('POST', reply, { channel: 'unknown' })).status, 400);
    const overdue = await queue('overdue');
    assert.ok(overdue.inquiries.some((row) => row.id === inquiry.id));
    const laterPage = await queue('all&offset=999');
    assert.deepEqual(laterPage.inquiries, []);
    assert.equal(laterPage.awaiting, overdue.awaiting);
    assert.equal((await call('POST', reply, { channel: 'email' })).status, 204);
    assert.equal((await call('POST', reply, { channel: 'phone' })).status, 204);
    const awaiting = await queue('all');
    assert.equal(awaiting.awaiting, overdue.awaiting - 1);
    assert.ok(!awaiting.inquiries.some((row) => row.id === inquiry.id));
    assert.ok(awaiting.inquiries.some((row) => row.contactId === id));
    const answered = (await details()).inquiries.find((row) => row.id === inquiry.id);
    assert.ok(answered.respondedAt);
    assert.ok(answered.respondedBy);
    assert.equal(answered.responseChannel, 'email');
    assert.equal(answered.overdue, false);
    const updated = (await staff().then((res) => res.json())).contacts.find((row) => row.id === id);
    assert.equal(updated.status, 'Partner/Donor');
    const reset = await call('PATCH', route, { ownerId: 1, status: 'New', revision });
    assert.equal(reset.status, 200);
    revision = (await reset.json()).revision;
  });
  assert.equal((await call('POST', '/export', {})).status, 403);
  testRole = 'admin';
  await pool.query("UPDATE supporter SET full_name = '=1+1' WHERE supporter_id = $1", [id]);
  const exported = await call('POST', '/export', { status: 'New', owner: '1', pillar: '1', type: 'donor', category: 'individuals', search: email });
  assert.equal(exported.status, 200);
  const csv = await exported.text();
  assert.match(csv, /"'=1\+1"/);
  assert.ok(csv.includes(email));
  assert.ok(!csv.includes('Sample internal follow-up'));
  assert.equal(csv.trimEnd().split('\r\n').length, 2);
  const { rows: auditRows } = await pool.query("SELECT event FROM staff_audit_event WHERE event->>'action' = 'crm.export' ORDER BY occurred_at");
  assert.equal(auditRows.at(-1).event.actorId, 'test-staff');

  const manual = { email: 'manual+' + email, name: 'Manually added partner', country: 'Solomon Islands', region: 'Guadalcanal' };
  assert.equal((await call('GET', '/options').then((res) => res.json())).supportsSecondaryEmail, true);
  testRole = 'viewer';
  assert.equal((await call('POST', '/contacts', manual)).status, 403);
  testRole = 'editor';
  assert.equal((await call('POST', '/contacts', { ...manual, phone: '123' })).status, 400);
  assert.equal((await call('POST', '/contacts', { ...manual, secondaryEmail: 'missing-at.example.org' })).status, 400);
  const created = await call('POST', '/contacts', {
    ...manual, email: manual.email.toUpperCase(), secondaryEmail: 'Alternate+' + email.toUpperCase(),
  });
  assert.equal(created.status, 201);
  const added = await created.json();
  assert.equal((await call('POST', '/contacts', manual)).status, 409);
  const profile = '/contacts/' + added.id;
  const editProfile = { ...manual, name: 'Updated partner', phone: '8015550123', revision: added.revision };
  assert.equal((await call('PATCH', profile + '/profile', { ...editProfile, phone: 'Call 8015550123' })).status, 400);
  assert.equal((await call('PATCH', profile + '/profile', { ...editProfile, secondaryEmail: 'missing@domain' })).status, 400);
  assert.equal((await call('PATCH', profile + '/profile', editProfile)).status, 200);
  assert.equal((await call('PATCH', profile + '/profile', editProfile)).status, 409);
  const saved = await call('GET', profile).then((res) => res.json());
  assert.deepEqual(saved.profile, { ...manual, name: 'Updated partner', phone: '(801)-555-0123',
    secondaryEmail: 'alternate+' + email, revision: added.revision + 1 });
  assert.equal((await call('PATCH', profile + '/profile', {
    ...manual, phone: '+6777412345', secondaryEmail: '', revision: saved.profile.revision,
  })).status, 200);
  const international = await call('GET', profile).then((res) => res.json());
  assert.equal(international.profile.phone, '+677 74 12345');
  assert.equal(international.profile.secondaryEmail, null);

  const draftsPath = profile + '/note-drafts';
  const listDrafts = () => call('GET', draftsPath).then((res) => res.json()).then(({ drafts }) => drafts);
  assert.equal((await call('POST', draftsPath, { text: 'Original draft' })).status, 201);
  const [draft] = await listDrafts();
  const draftPath = draftsPath + '/' + draft.id;
  const changed = { version: draft.version, text: 'Edited by its author' };
  testActor = peer;
  assert.deepEqual(await listDrafts(), []);
  assert.equal((await call('PATCH', draftPath, changed)).status, 409);
  assert.equal((await call('DELETE', draftPath, { version: draft.version })).status, 409);
  testActor = 'test-staff';
  testRole = 'viewer';
  assert.equal((await call('GET', draftsPath)).status, 403);
  assert.equal((await call('PATCH', draftPath, changed)).status, 403);
  assert.equal((await call('DELETE', draftPath, { version: draft.version })).status, 403);
  testRole = null;
  assert.equal((await call('PATCH', draftPath, changed)).status, 401);
  testRole = 'editor';
  assert.equal((await call('PATCH', draftPath, changed)).status, 200);
  assert.equal((await call('PATCH', draftPath, changed)).status, 409);
  assert.equal((await call('DELETE', draftPath, { version: draft.version })).status, 409);
  const [edited] = await listDrafts();
  assert.equal(edited.text, changed.text);
  assert.notEqual(edited.version, draft.version);
  assert.equal((await call('POST', draftPath + '/approve', { version: edited.version })).status, 403);
  testRole = 'admin';
  testActor = reviewer;
  assert.equal((await call('POST', draftPath + '/approve', { version: draft.version })).status, 409);
  assert.equal((await call('PATCH', draftPath, { version: edited.version, text: 'Edited by admin' })).status, 200);
  const [reviewed] = await listDrafts();
  assert.equal((await call('POST', draftPath + '/approve', { version: reviewed.version })).status, 201);
  assert.equal((await call('DELETE', draftPath, { version: reviewed.version })).status, 409);
  assert.equal((await call('PATCH', draftPath, { version: reviewed.version, text: 'Too late' })).status, 409);
  assert.deepEqual(await listDrafts(), []);
  const withNote = await call('GET', profile).then((res) => res.json());
  assert.equal(withNote.notes[0].text, 'Edited by admin');

  for (const discardAsAdmin of [false, true]) {
    testActor = 'test-staff';
    testRole = 'editor';
    assert.equal((await call('POST', draftsPath, { text: 'Discard this fictional draft' })).status, 201);
    const [discard] = await listDrafts();
    if (discardAsAdmin) {
      testActor = reviewer;
      testRole = 'admin';
    }
    assert.equal((await call('DELETE', draftsPath + '/' + discard.id, { version: discard.version })).status, 204);
    assert.deepEqual(await listDrafts(), []);
    const events = await pool.query(
      "SELECT actor_id FROM staff_audit_event WHERE action='crm.note_draft_discard' AND target_id=$1",
      [String(discard.id)],
    );
    assert.deepEqual(events.rows, [{ actor_id: testActor }]);
  }
  testActor = 'test-staff';
  testRole = 'editor';
  const note = detailsAfter.notes[0];
  const additional = detailsAfter.contacts[0];
  assert.equal((await call('PATCH', route + '/notes/' + note.id, { revision: note.revision, text: 'Corrected notes' })).status, 200);
  assert.equal((await call('PATCH', route + '/additional-contacts/' + additional.id, {
    revision: additional.revision, name: 'Updated additional contact',
  })).status, 200);
  const archive = { revision, archived: true };
  assert.equal((await call('PATCH', route + '/archive', archive)).status, 403);
  assert.equal((await call('DELETE', route + '/notes/' + note.id, { revision: note.revision + 1 })).status, 403);
  testRole = 'admin';
  assert.equal((await call('DELETE', route + '/notes/' + note.id, { revision: note.revision + 1 })).status, 200);
  assert.equal((await call('DELETE', route + '/additional-contacts/' + additional.id, { revision: additional.revision + 1 })).status, 200);
  const archived = await call('PATCH', route + '/archive', archive);
  assert.equal(archived.status, 200);
  assert.ok(!(await staff().then((res) => res.json())).contacts.some((record) => record.id === id));
  assert.ok((await call('GET', '/contacts?archived=yes').then((res) => res.json())).contacts.some((record) => record.id === id));
  assert.ok((await (await search({ search: email, archived: 'yes' })).json()).contacts.some((record) => record.id === id));
  assert.equal((await details()).inquiries.length, 3);
  assert.equal((await call('PATCH', route + '/archive', { archived: false, revision: (await archived.json()).revision })).status, 200);
  assert.ok((await staff().then((res) => res.json())).contacts.some((record) => record.id === id));
  const logged = await pool.query("SELECT event FROM staff_audit_event WHERE event->>'action' = 'crm.contact_archive'");
  assert.ok(logged.rows.some(({ event }) => event.targetId === String(id) && event.actorId === 'test-staff'));
});
