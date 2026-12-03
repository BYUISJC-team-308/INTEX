import { randomUUID } from 'node:crypto';
import { CognitoIdentityProviderClient, AdminAddUserToGroupCommand, AdminCreateUserCommand,
  AdminDisableUserCommand, AdminEnableUserCommand, AdminSetUserMFAPreferenceCommand, AdminUpdateUserAttributesCommand,
  AdminUserGlobalSignOutCommand } from '@aws-sdk/client-cognito-identity-provider';
import { createAuditEvent } from './audit-event.js';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;

export function createStaffInviter({ pool, userPoolId, cognito } = {}) {
  if (typeof pool?.connect !== 'function' || !/^[\w-]+_[A-Za-z0-9]+$/u.test(userPoolId ?? '')) {
    throw new TypeError('Staff invitations require a database and Cognito user pool');
  }
  const client = cognito ?? new CognitoIdentityProviderClient({ region: userPoolId.split('_')[0] });
  if (typeof client.send !== 'function') throw new TypeError('A Cognito client is required');

  return async ({ email, name, role, actorId, actorIsSuperAdmin = false }) => {
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const normalizedName = typeof name === 'string' ? name.trim().replace(/\s+/gu, ' ') : '';
    if (!emailPattern.test(normalizedEmail) || normalizedEmail.length > 255
      || !normalizedName || normalizedName.length > 120
      || !['staff', 'admin', 'super_admin'].includes(role)) {
      return { error: 'invalid_invitation' };
    }
    if (role === 'super_admin' && !actorIsSuperAdmin) {
      return { error: 'super_admin_protected' };
    }
    const isSuperAdmin = role === 'super_admin';
    const accessRole = (role === 'admin' || isSuperAdmin) ? 'admin' : 'editor';
    const staffRole = isSuperAdmin ? 'Super Admin' : accessRole === 'admin' ? 'Administrator' : 'Field staff';
    const existing = await pool.query('SELECT staff_user_id, auth_subject FROM staff_user WHERE lower(staff_email) = $1', [normalizedEmail]);
    if (existing.rows.some((row) => row.auth_subject !== null)) return { error: 'already_exists' };
    const inactiveId = existing.rows[0]?.staff_user_id ?? null;

    // shortcut: Cognito may send the email before a later group or database failure;
    // the missing database role still denies access, and an operator must reconcile that invite.
    const created = await client.send(new AdminCreateUserCommand({
      UserPoolId: userPoolId, Username: normalizedEmail,
      DesiredDeliveryMediums: ['EMAIL'],
      UserAttributes: [{ Name: 'email', Value: normalizedEmail }, { Name: 'name', Value: normalizedName }],
    }), { abortSignal: AbortSignal.timeout(8_000) });
    const subject = created.User?.Attributes?.find(attribute => attribute.Name === 'sub')?.Value;
    const username = created.User?.Username;
    if (!subject || !username) throw new Error('Cognito returned an incomplete staff identity');
    await client.send(new AdminSetUserMFAPreferenceCommand({
      UserPoolId: userPoolId, Username: username,
      EmailMfaSettings: { Enabled: true, PreferredMfa: true },
    }), { abortSignal: AbortSignal.timeout(8_000) });
    await client.send(new AdminAddUserToGroupCommand({
      UserPoolId: userPoolId, Username: username,
      GroupName: 'field-staff',
    }), { abortSignal: AbortSignal.timeout(8_000) });

    const db = await pool.connect();
    try {
      await db.query('BEGIN');
      if (inactiveId) {
        try {
          await db.query(`UPDATE staff_user SET staff_name = $2, staff_role = $3, auth_subject = $4, access_role = $5, is_super_admin = $6
            WHERE staff_user_id = $1`,
          [inactiveId, normalizedName, staffRole, subject, accessRole, isSuperAdmin]);
        } catch (error) {
          if (error?.code !== '42703') throw error;
          await db.query(`UPDATE staff_user SET staff_name = $2, staff_role = $3, auth_subject = $4, access_role = $5
            WHERE staff_user_id = $1`,
          [inactiveId, normalizedName, staffRole, subject, accessRole]);
        }
      } else {
        try {
          await db.query(`INSERT INTO staff_user (staff_email, staff_name, staff_role, auth_subject, access_role, is_super_admin)
            VALUES ($1, $2, $3, $4, $5, $6)`,
          [normalizedEmail, normalizedName, staffRole, subject, accessRole, isSuperAdmin]);
        } catch (error) {
          if (error?.code !== '42703') throw error;
          await db.query(`INSERT INTO staff_user (staff_email, staff_name, staff_role, auth_subject, access_role)
            VALUES ($1, $2, $3, $4, $5)`,
          [normalizedEmail, normalizedName, staffRole, subject, accessRole]);
        }
      }
      const event = createAuditEvent({ requestId: randomUUID(), actorId, surface: 'admin',
        action: 'staff.invite', targetType: 'staff_user', targetId: subject, outcome: 'allowed' });
      await db.query('INSERT INTO staff_audit_event (request_id, occurred_at, event) VALUES ($1, $2, $3)',
        [event.requestId, event.occurredAt, { ...event, role: accessRole, isSuperAdmin }]);
      await db.query('COMMIT');
      return { email: normalizedEmail, name: normalizedName, role, isSuperAdmin };
    } catch (error) {
      await db.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      db.release();
    }
  };
}

export function createStaffRemover({ pool, userPoolId, cognito } = {}) {
  if (typeof pool?.connect !== 'function' || !/^[\w-]+_[A-Za-z0-9]+$/u.test(userPoolId ?? '')) {
    throw new TypeError('Staff removal requires a database and Cognito user pool');
  }
  const client = cognito ?? new CognitoIdentityProviderClient({ region: userPoolId.split('_')[0] });
  if (typeof client.send !== 'function') throw new TypeError('A Cognito client is required');

  return async ({ staffUserId, actorId, actorIsSuperAdmin = false }) => {
    const id = Number(staffUserId);
    if (!Number.isInteger(id) || id < 1 || id > 2147483647 || typeof actorId !== 'string' || !actorId.trim()) {
      return { error: 'invalid_staff_member' };
    }
    const db = await pool.connect();
    let target;
    try {
      await db.query('BEGIN');
      let rows;
      try {
        ({ rows } = await db.query(`
          SELECT staff_user_id AS id, staff_email AS email, staff_name AS name,
            auth_subject AS "authSubject", access_role AS role, is_super_admin AS "isSuperAdmin"
          FROM staff_user
          WHERE staff_user_id = $1 AND auth_subject IS NOT NULL
          FOR UPDATE
        `, [id]));
      } catch (error) {
        if (error?.code !== '42703') throw error;
        ({ rows } = await db.query(`
          SELECT staff_user_id AS id, staff_email AS email, staff_name AS name,
            auth_subject AS "authSubject", access_role AS role
          FROM staff_user
          WHERE staff_user_id = $1 AND auth_subject IS NOT NULL
          FOR UPDATE
        `, [id]));
      }
      target = rows[0];
      if (!target) {
        await db.query('ROLLBACK');
        return { error: 'not_found' };
      }
      if (target.authSubject === actorId) {
        await db.query('ROLLBACK');
        return { error: 'cannot_remove_self' };
      }
      if (target.isSuperAdmin && !actorIsSuperAdmin) {
        await db.query('ROLLBACK');
        return { error: 'super_admin_protected' };
      }
      if (target.role === 'admin') {
        const { rows: [counts] } = await db.query(`
          SELECT count(*)::integer AS admins
          FROM staff_user
          WHERE auth_subject IS NOT NULL AND access_role = 'admin' AND staff_user_id <> $1
        `, [id]);
        if ((counts?.admins ?? 0) < 1) {
          await db.query('ROLLBACK');
          return { error: 'last_admin' };
        }
      }
      // Delete active sessions before clearing auth_subject (FK references staff_user.auth_subject).
      await db.query('DELETE FROM staff_session WHERE auth_subject = $1', [target.authSubject]);
      await db.query('UPDATE staff_user SET auth_subject = NULL, access_role = NULL WHERE staff_user_id = $1', [id]);
      const event = createAuditEvent({
        requestId: randomUUID(),
        actorId,
        surface: 'admin',
        action: 'staff.remove',
        targetType: 'staff_user',
        targetId: target.authSubject,
        outcome: 'allowed',
      });
      await db.query(
        'INSERT INTO staff_audit_event (request_id, occurred_at, event) VALUES ($1, $2, $3)',
        [event.requestId, event.occurredAt, { ...event, staffUserId: target.id, removedRole: target.role }],
      );
      await db.query('COMMIT');
    } catch (error) {
      await db.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      db.release();
    }

    let cognitoDisabled = false;
    try {
      await client.send(new AdminDisableUserCommand({
        UserPoolId: userPoolId,
        Username: target.email,
      }), { abortSignal: AbortSignal.timeout(8_000) });
      await client.send(new AdminUserGlobalSignOutCommand({
        UserPoolId: userPoolId,
        Username: target.email,
      }), { abortSignal: AbortSignal.timeout(8_000) });
      cognitoDisabled = true;
    } catch (error) {
      if (error?.name === 'UserNotFoundException') {
        cognitoDisabled = true;
      } else {
        console.error('Cognito user disable skipped:', error?.name || 'unknown_error');
      }
    }

    return {
      id: target.id,
      email: target.email,
      name: target.name,
      role: target.role,
      cognitoDisabled,
    };
  };
}

export function createStaffRoleUpdater({ pool } = {}) {
  if (typeof pool?.connect !== 'function') {
    throw new TypeError('Staff role updates require a database pool');
  }
  return async ({ staffUserId, role, actorId, actorIsSuperAdmin = false }) => {
    const id = Number(staffUserId);
    if (!Number.isInteger(id) || id < 1 || id > 2147483647
      || !['staff', 'editor', 'admin'].includes(role)
      || typeof actorId !== 'string' || !actorId.trim()) {
      return { error: 'invalid_role' };
    }
    const accessRole = role === 'admin' ? 'admin' : 'editor';
    const staffRole = accessRole === 'admin' ? 'Administrator' : 'Field staff';
    const db = await pool.connect();
    try {
      await db.query('BEGIN');
      let rows;
      try {
        ({ rows } = await db.query(`
          SELECT staff_user_id AS id, staff_email AS email, staff_name AS name,
            auth_subject AS "authSubject", access_role AS role, is_super_admin AS "isSuperAdmin"
          FROM staff_user
          WHERE staff_user_id = $1 AND auth_subject IS NOT NULL
          FOR UPDATE
        `, [id]));
      } catch (error) {
        if (error?.code !== '42703') throw error;
        ({ rows } = await db.query(`
          SELECT staff_user_id AS id, staff_email AS email, staff_name AS name,
            auth_subject AS "authSubject", access_role AS role
          FROM staff_user
          WHERE staff_user_id = $1 AND auth_subject IS NOT NULL
          FOR UPDATE
        `, [id]));
      }
      const target = rows[0];
      if (!target) {
        await db.query('ROLLBACK');
        return { error: 'not_found' };
      }
      if (target.authSubject === actorId) {
        await db.query('ROLLBACK');
        return { error: 'cannot_change_own_role' };
      }
      if (target.isSuperAdmin && !actorIsSuperAdmin) {
        await db.query('ROLLBACK');
        return { error: 'super_admin_protected' };
      }
      if (target.role === 'admin' && accessRole !== 'admin') {
        const { rows: [counts] } = await db.query(`
          SELECT count(*)::integer AS admins
          FROM staff_user
          WHERE auth_subject IS NOT NULL AND access_role = 'admin' AND staff_user_id <> $1
        `, [id]);
        if ((counts?.admins ?? 0) < 1) {
          await db.query('ROLLBACK');
          return { error: 'last_admin' };
        }
      }
      await db.query(
        'UPDATE staff_user SET access_role = $2, staff_role = $3 WHERE staff_user_id = $1',
        [id, accessRole, staffRole],
      );
      const event = createAuditEvent({
        requestId: randomUUID(),
        actorId,
        surface: 'admin',
        action: 'staff.role_change',
        targetType: 'staff_user',
        targetId: target.authSubject,
        outcome: 'allowed',
      });
      await db.query(
        'INSERT INTO staff_audit_event (request_id, occurred_at, event) VALUES ($1, $2, $3)',
        [event.requestId, event.occurredAt, { ...event, previousRole: target.role, role: accessRole }],
      );
      await db.query('COMMIT');
      return { id: target.id, email: target.email, name: target.name, role: accessRole };
    } catch (error) {
      await db.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      db.release();
    }
  };
}

export function createStaffMemberUpdater({ pool, userPoolId, cognito } = {}) {
  if (typeof pool?.connect !== 'function' || !/^[\w-]+_[A-Za-z0-9]+$/u.test(userPoolId ?? '')) {
    throw new TypeError('Staff member updates require a database and Cognito user pool');
  }
  const client = cognito ?? new CognitoIdentityProviderClient({ region: userPoolId.split('_')[0] });
  if (typeof client.send !== 'function') throw new TypeError('A Cognito client is required');

  return async ({ staffUserId, name, email, role, actorId, actorIsSuperAdmin = false }) => {
    const id = Number(staffUserId);
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const normalizedName = typeof name === 'string' ? name.trim().replace(/\s+/gu, ' ') : '';
    if (!Number.isInteger(id) || id < 1 || id > 2147483647
      || !emailPattern.test(normalizedEmail) || normalizedEmail.length > 255
      || !normalizedName || normalizedName.length > 120
      || !['staff', 'editor', 'admin', 'super_admin'].includes(role)
      || typeof actorId !== 'string' || !actorId.trim()) {
      return { error: 'invalid_member' };
    }
    const nextIsSuperAdmin = role === 'super_admin';
    const accessRole = (role === 'admin' || nextIsSuperAdmin) ? 'admin' : 'editor';
    const staffRole = nextIsSuperAdmin ? 'Super Admin' : accessRole === 'admin' ? 'Administrator' : 'Field staff';
    const db = await pool.connect();
    let target;
    try {
      await db.query('BEGIN');
      let rows;
      try {
        ({ rows } = await db.query(`
          SELECT staff_user_id AS id, staff_email AS email, staff_name AS name,
            auth_subject AS "authSubject", access_role AS role, is_super_admin AS "isSuperAdmin"
          FROM staff_user
          WHERE staff_user_id = $1 AND auth_subject IS NOT NULL
          FOR UPDATE
        `, [id]));
      } catch (error) {
        if (error?.code !== '42703') throw error;
        ({ rows } = await db.query(`
          SELECT staff_user_id AS id, staff_email AS email, staff_name AS name,
            auth_subject AS "authSubject", access_role AS role
          FROM staff_user
          WHERE staff_user_id = $1 AND auth_subject IS NOT NULL
          FOR UPDATE
        `, [id]));
      }
      target = rows[0];
      if (!target) {
        await db.query('ROLLBACK');
        return { error: 'not_found' };
      }
      if (target.authSubject === actorId) {
        await db.query('ROLLBACK');
        return { error: 'cannot_edit_self' };
      }
      if ((target.isSuperAdmin || nextIsSuperAdmin !== Boolean(target.isSuperAdmin)) && !actorIsSuperAdmin) {
        await db.query('ROLLBACK');
        return { error: 'super_admin_protected' };
      }
      if (target.role === 'admin' && accessRole !== 'admin') {
        const { rows: [counts] } = await db.query(`
          SELECT count(*)::integer AS admins
          FROM staff_user
          WHERE auth_subject IS NOT NULL AND access_role = 'admin' AND staff_user_id <> $1
        `, [id]);
        if ((counts?.admins ?? 0) < 1) {
          await db.query('ROLLBACK');
          return { error: 'last_admin' };
        }
      }
      const dup = await db.query(
        'SELECT 1 FROM staff_user WHERE lower(staff_email) = $1 AND staff_user_id <> $2',
        [normalizedEmail, id],
      );
      if (dup.rows.length) {
        await db.query('ROLLBACK');
        return { error: 'already_exists' };
      }
      try {
        await db.query(
          'UPDATE staff_user SET staff_name = $2, staff_email = $3, access_role = $4, staff_role = $5, is_super_admin = $6 WHERE staff_user_id = $1',
          [id, normalizedName, normalizedEmail, accessRole, staffRole, nextIsSuperAdmin],
        );
      } catch (error) {
        if (error?.code !== '42703') throw error;
        await db.query(
          'UPDATE staff_user SET staff_name = $2, staff_email = $3, access_role = $4, staff_role = $5 WHERE staff_user_id = $1',
          [id, normalizedName, normalizedEmail, accessRole, staffRole],
        );
      }
      const event = createAuditEvent({
        requestId: randomUUID(),
        actorId,
        surface: 'admin',
        action: 'staff.member_update',
        targetType: 'staff_user',
        targetId: target.authSubject,
        outcome: 'allowed',
      });
      await db.query(
        'INSERT INTO staff_audit_event (request_id, occurred_at, event) VALUES ($1, $2, $3)',
        [event.requestId, event.occurredAt, { ...event, previousRole: target.role, role: accessRole, isSuperAdmin: nextIsSuperAdmin }],
      );
      await db.query('COMMIT');
    } catch (error) {
      await db.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      db.release();
    }

    try {
      await client.send(new AdminUpdateUserAttributesCommand({
        UserPoolId: userPoolId,
        Username: target.email,
        UserAttributes: [
          { Name: 'name', Value: normalizedName },
          { Name: 'email', Value: normalizedEmail },
        ],
      }), { abortSignal: AbortSignal.timeout(8_000) });
    } catch (error) {
      console.error('Cognito attribute update skipped:', error?.name || 'unknown_error');
    }

    return {
      id: target.id,
      email: normalizedEmail,
      name: normalizedName,
      role: accessRole,
      isSuperAdmin: nextIsSuperAdmin,
    };
  };
}

export function createStaffRestorer({ pool, userPoolId, cognito } = {}) {
  if (typeof pool?.connect !== 'function' || !/^[\w-]+_[A-Za-z0-9]+$/u.test(userPoolId ?? '')) {
    throw new TypeError('Staff restore requires a database and Cognito user pool');
  }
  const client = cognito ?? new CognitoIdentityProviderClient({ region: userPoolId.split('_')[0] });
  if (typeof client.send !== 'function') throw new TypeError('A Cognito client is required');

  return async ({ staffUserId, actorId }) => {
    const id = Number(staffUserId);
    if (!Number.isInteger(id) || id < 1 || id > 2147483647 || typeof actorId !== 'string' || !actorId.trim()) {
      return { error: 'invalid_staff_member' };
    }
    const db = await pool.connect();
    let target;
    let restoredRole = 'editor';
    let restoredSuperAdmin = false;
    try {
      await db.query('BEGIN');
      const { rows } = await db.query(`
        SELECT staff_user_id AS id, staff_email AS email, staff_name AS name,
          auth_subject AS "authSubject", is_super_admin AS "isSuperAdmin"
        FROM staff_user
        WHERE staff_user_id = $1 AND auth_subject IS NULL
        FOR UPDATE
      `, [id]);
      target = rows[0];
      if (!target) {
        await db.query('ROLLBACK');
        return { error: 'not_found' };
      }
      const { rows: auditRows } = await db.query(`
        SELECT event->>'targetId' AS "authSubject", event->>'removedRole' AS "removedRole"
        FROM staff_audit_event
        WHERE event->>'action' = 'staff.remove' AND (event->>'staffUserId')::integer = $1
        ORDER BY occurred_at DESC
        LIMIT 1
      `, [id]);
      const prior = auditRows[0];
      if (!prior?.authSubject) {
        await db.query('ROLLBACK');
        return { error: 'restore_unavailable' };
      }
      restoredRole = prior.removedRole === 'admin' ? 'admin' : 'editor';
      restoredSuperAdmin = target.isSuperAdmin === true;
      await db.query(
        'UPDATE staff_user SET auth_subject = $2, access_role = $3 WHERE staff_user_id = $1',
        [id, prior.authSubject, restoredRole],
      );
      const event = createAuditEvent({
        requestId: randomUUID(),
        actorId,
        surface: 'admin',
        action: 'staff.restore',
        targetType: 'staff_user',
        targetId: prior.authSubject,
        outcome: 'allowed',
      });
      await db.query(
        'INSERT INTO staff_audit_event (request_id, occurred_at, event) VALUES ($1, $2, $3)',
        [event.requestId, event.occurredAt, { ...event, staffUserId: id, role: restoredRole }],
      );
      await db.query('COMMIT');
    } catch (error) {
      await db.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      db.release();
    }

    try {
      await client.send(new AdminEnableUserCommand({
        UserPoolId: userPoolId,
        Username: target.email,
      }), { abortSignal: AbortSignal.timeout(8_000) });
    } catch (error) {
      console.error('Cognito user re-enable skipped:', error?.name || 'unknown_error');
    }

    return {
      id: target.id,
      email: target.email,
      name: target.name,
      role: restoredRole,
      isSuperAdmin: restoredSuperAdmin,
    };
  };
}
