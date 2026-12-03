import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createStaffInviter, createStaffRemover, createStaffRoleUpdater } from './staff-invites.js';

function fixture({ existing = false, failGroup = false, failMfa = false } = {}) {
  const commands = [];
  const queries = [];
  const db = { async query(sql, values) { queries.push({ sql, values }); return { rows: [] }; }, release() {} };
  const pool = {
    async query() { return { rows: existing ? [{}] : [] }; },
    async connect() { return db; },
  };
  const cognito = { async send(command) {
    commands.push(command);
    if (command.constructor.name === 'AdminAddUserToGroupCommand' && failGroup) throw new Error('group unavailable');
    if (command.constructor.name === 'AdminSetUserMFAPreferenceCommand' && failMfa) throw new Error('MFA unavailable');
    if (command.constructor.name === 'AdminCreateUserCommand') {
      return { User: { Username: 'generated-name', Attributes: [{ Name: 'sub', Value: 'subject-1' }] } };
    }
    return {};
  } };
  return { commands, queries, invite: createStaffInviter({ pool, cognito, userPoolId: 'us-west-2_Test' }) };
}

test('admin invitation activates email MFA and field group before database access grant and audit', async () => {
  const { commands, queries, invite } = fixture();
  const result = await invite({ email: ' NEW@Example.org ', name: ' New  Person ', role: 'admin', actorId: 'admin-1' });
  assert.deepEqual(result, { email: 'new@example.org', name: 'New Person', role: 'admin', isSuperAdmin: false });
  assert.equal(commands[0].constructor.name, 'AdminCreateUserCommand');
  assert.equal(commands[0].input.Username, 'new@example.org');
  assert.deepEqual(commands[0].input.DesiredDeliveryMediums, ['EMAIL']);
  assert.equal(commands[1].constructor.name, 'AdminSetUserMFAPreferenceCommand');
  assert.deepEqual(commands[1].input.EmailMfaSettings, { Enabled: true, PreferredMfa: true });
  assert.equal(commands[2].constructor.name, 'AdminAddUserToGroupCommand');
  assert.equal(commands[2].input.GroupName, 'field-staff');
  assert.deepEqual(queries.map(({ sql }) => sql.trim().split(/\s+/u)[0]), ['BEGIN', 'INSERT', 'INSERT', 'COMMIT']);
  assert.deepEqual(queries[1].values.slice(-3), ['subject-1', 'admin', false]);
  assert.equal(queries[2].values[2].actorId, 'admin-1');
  assert.equal(queries[2].values[2].role, 'admin');
});

test('invalid, duplicate, MFA-failed, and group-failed invitations never grant database access', async () => {
  const duplicate = fixture({ existing: true });
  assert.deepEqual(await duplicate.invite({ email: 'a@example.org', name: 'A', role: 'staff', actorId: 'admin-1' }),
    { error: 'already_exists' });
  assert.equal(duplicate.commands.length, 0);
  const failed = fixture({ failGroup: true });
  assert.deepEqual(await failed.invite({ email: 'bad', name: 'A', role: 'admin', actorId: 'admin-1' }),
    { error: 'invalid_invitation' });
  await assert.rejects(failed.invite({ email: 'a@example.org', name: 'A', role: 'staff', actorId: 'admin-1' }));
  assert.equal(failed.queries.length, 0);
  const mfaFailed = fixture({ failMfa: true });
  await assert.rejects(mfaFailed.invite({ email: 'mfa@example.org', name: 'MFA', role: 'staff', actorId: 'admin-1' }));
  assert.equal(mfaFailed.queries.length, 0);
});

test('database or audit failure rolls back the access grant', async () => {
  const queries = [];
  const pool = {
    query: async () => ({ rows: [] }),
    connect: async () => ({
      async query(sql) {
        queries.push(sql.trim().split(/\s+/u)[0]);
        if (sql.includes('INSERT INTO staff_audit_event')) throw new Error('audit unavailable');
      },
      release() {},
    }),
  };
  const cognito = { async send(command) {
    return command.constructor.name === 'AdminCreateUserCommand'
      ? { User: { Username: 'staff@example.org', Attributes: [{ Name: 'sub', Value: 'subject-1' }] } } : {};
  } };
  const invite = createStaffInviter({ pool, cognito, userPoolId: 'us-west-2_Test' });
  await assert.rejects(invite({ email: 'staff@example.org', name: 'Staff', role: 'staff', actorId: 'admin-1' }));
  assert.deepEqual(queries, ['BEGIN', 'INSERT', 'INSERT', 'ROLLBACK']);
});

test('staff removal prevents self-removal and last-admin removal, and revokes sessions + Cognito for other members', async () => {
  const queries = [];
  const commands = [];
  let row = { id: 2, email: 'editor@example.org', name: 'Editor', authSubject: 'sub-2', role: 'editor' };
  let otherAdmins = 1;
  const db = {
    async query(sql, values) {
      queries.push({ sql: sql.trim().split(/\s+/u)[0], values });
      if (sql.includes('FOR UPDATE')) return { rows: row ? [row] : [] };
      if (sql.includes('count(*)::integer AS admins')) return { rows: [{ admins: otherAdmins }] };
      return { rows: [] };
    },
    release() {},
  };
  const pool = { async connect() { return db; } };
  const cognito = { async send(cmd) { commands.push(cmd); return {}; } };
  const remove = createStaffRemover({ pool, cognito, userPoolId: 'us-west-2_Test' });

  // Prevent removing self
  assert.deepEqual(await remove({ staffUserId: 2, actorId: 'sub-2' }), { error: 'cannot_remove_self' });

  // Prevent removing last admin
  row = { id: 3, email: 'admin2@example.org', name: 'Admin 2', authSubject: 'sub-3', role: 'admin' };
  otherAdmins = 0;
  assert.deepEqual(await remove({ staffUserId: 3, actorId: 'sub-1' }), { error: 'last_admin' });

  // Remove editor cleanly
  queries.length = 0;
  row = { id: 2, email: 'editor@example.org', name: 'Editor', authSubject: 'sub-2', role: 'editor' };
  const result = await remove({ staffUserId: 2, actorId: 'sub-1' });
  assert.equal(result.email, 'editor@example.org');
  assert.equal(result.cognitoDisabled, true);
  assert.deepEqual(queries.map((q) => q.sql), ['BEGIN', 'SELECT', 'DELETE', 'UPDATE', 'INSERT', 'COMMIT']);
  assert.equal(commands[0].constructor.name, 'AdminDisableUserCommand');
  assert.equal(commands[1].constructor.name, 'AdminUserGlobalSignOutCommand');
});

test('staff role updater promotes/demotes other members and blocks self or last-admin demotion', async () => {
  const queries = [];
  let row = { id: 2, email: 'editor@example.org', name: 'Editor', authSubject: 'sub-2', role: 'editor' };
  let otherAdmins = 1;
  const db = {
    async query(sql, values) {
      queries.push({ sql: sql.trim().split(/\s+/u)[0], values });
      if (sql.includes('FOR UPDATE')) return { rows: row ? [row] : [] };
      if (sql.includes('count(*)::integer AS admins')) return { rows: [{ admins: otherAdmins }] };
      return { rows: [] };
    },
    release() {},
  };
  const updateRole = createStaffRoleUpdater({ pool: { async connect() { return db; } } });

  assert.deepEqual(await updateRole({ staffUserId: 2, role: 'admin', actorId: 'sub-2' }),
    { error: 'cannot_change_own_role' });

  row = { id: 3, email: 'admin2@example.org', name: 'Admin 2', authSubject: 'sub-3', role: 'admin' };
  otherAdmins = 0;
  assert.deepEqual(await updateRole({ staffUserId: 3, role: 'editor', actorId: 'sub-1' }),
    { error: 'last_admin' });

  queries.length = 0;
  row = { id: 2, email: 'editor@example.org', name: 'Editor', authSubject: 'sub-2', role: 'editor' };
  const ok = await updateRole({ staffUserId: 2, role: 'admin', actorId: 'sub-1' });
  assert.deepEqual(ok, { id: 2, email: 'editor@example.org', name: 'Editor', role: 'admin' });
  assert.deepEqual(queries.map((q) => q.sql), ['BEGIN', 'SELECT', 'UPDATE', 'INSERT', 'COMMIT']);

  // Regular admin cannot demote a Super Admin; another Super Admin can
  row = { id: 4, email: 'super@example.org', name: 'Super', authSubject: 'sub-4', role: 'admin', isSuperAdmin: true };
  otherAdmins = 1;
  assert.deepEqual(await updateRole({ staffUserId: 4, role: 'editor', actorId: 'sub-1', actorIsSuperAdmin: false }),
    { error: 'super_admin_protected' });
  const superOk = await updateRole({ staffUserId: 4, role: 'editor', actorId: 'sub-1', actorIsSuperAdmin: true });
  assert.equal(superOk.role, 'editor');
});
