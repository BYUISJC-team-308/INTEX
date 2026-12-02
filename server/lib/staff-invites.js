import { randomUUID } from 'node:crypto';
import { CognitoIdentityProviderClient, AdminAddUserToGroupCommand, AdminCreateUserCommand,
  AdminSetUserMFAPreferenceCommand } from '@aws-sdk/client-cognito-identity-provider';
import { createAuditEvent } from './audit-event.js';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;

export function createStaffInviter({ pool, userPoolId, cognito } = {}) {
  if (typeof pool?.connect !== 'function' || !/^[\w-]+_[A-Za-z0-9]+$/u.test(userPoolId ?? '')) {
    throw new TypeError('Staff invitations require a database and Cognito user pool');
  }
  const client = cognito ?? new CognitoIdentityProviderClient({ region: userPoolId.split('_')[0] });
  if (typeof client.send !== 'function') throw new TypeError('A Cognito client is required');

  return async ({ email, name, role, actorId }) => {
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const normalizedName = typeof name === 'string' ? name.trim().replace(/\s+/gu, ' ') : '';
    if (!emailPattern.test(normalizedEmail) || normalizedEmail.length > 255
      || !normalizedName || normalizedName.length > 120
      || !['staff', 'admin'].includes(role)) {
      return { error: 'invalid_invitation' };
    }
    const existing = await pool.query('SELECT 1 FROM staff_user WHERE lower(staff_email) = $1', [normalizedEmail]);
    if (existing.rows.length) return { error: 'already_exists' };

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
      await db.query(`INSERT INTO staff_user (staff_email, staff_name, staff_role, auth_subject, access_role)
        VALUES ($1, $2, $3, $4, $5)`,
      [normalizedEmail, normalizedName, role === 'admin' ? 'Administrator' : 'Field staff',
        subject, role === 'admin' ? 'admin' : 'editor']);
      const event = createAuditEvent({ requestId: randomUUID(), actorId, surface: 'admin',
        action: 'staff.invite', targetType: 'staff_user', targetId: subject, outcome: 'allowed' });
      await db.query('INSERT INTO staff_audit_event (request_id, occurred_at, event) VALUES ($1, $2, $3)',
        [event.requestId, event.occurredAt, { ...event, role }]);
      await db.query('COMMIT');
      return { email: normalizedEmail, name: normalizedName, role };
    } catch (error) {
      await db.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      db.release();
    }
  };
}
