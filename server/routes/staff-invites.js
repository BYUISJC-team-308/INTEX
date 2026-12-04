import { Router } from 'express';
import { getVerifiedStaff, requireStaffRoles } from '../lib/staff-access.js';

export function createStaffInviteRouter(pool, verifyStaff, invite, { remove, updateRole, updateMember, restore } = {}) {
  if (typeof verifyStaff !== 'function' || typeof invite !== 'function') {
    throw new TypeError('Verified staff and an invitation service are required');
  }
  const router = Router();
  router.use(verifyStaff, requireStaffRoles('admin'), (req, res, next) => {
    if (getVerifiedStaff(res).temporaryTa && !['GET', 'HEAD'].includes(req.method)) {
      return res.status(403).json({ error: 'forbidden' });
    }
    return next();
  });
  router.get('/', async (_req, res) => {
    try {
      const actor = getVerifiedStaff(res);
      let rows;
      try {
        ({ rows } = await pool.query(`SELECT staff_user_id AS id, staff_email AS email, staff_name AS name,
          access_role AS role, is_super_admin AS "isSuperAdmin", (auth_subject = $1) AS "isYou"
          FROM staff_user WHERE auth_subject IS NOT NULL
          ORDER BY is_super_admin DESC, staff_name, staff_user_id`, [actor.staffId]));
      } catch (error) {
        if (error?.code !== '42703') throw error;
        ({ rows } = await pool.query(`SELECT staff_user_id AS id, staff_email AS email, staff_name AS name,
          access_role AS role, false AS "isSuperAdmin", (auth_subject = $1) AS "isYou"
          FROM staff_user WHERE auth_subject IS NOT NULL
          ORDER BY staff_name, staff_user_id`, [actor.staffId]));
      }
      return res.json({ staff: rows, actorIsSuperAdmin: actor.isSuperAdmin === true });
    } catch {
      return res.status(503).json({ error: 'staff_list_unavailable' });
    }
  });
  router.post('/', async (req, res) => {
    try {
      const actor = getVerifiedStaff(res);
      const result = await invite({
        ...req.body,
        actorId: actor.staffId,
        actorIsSuperAdmin: actor.isSuperAdmin === true,
      });
      if (result.error === 'super_admin_protected') return res.status(403).json(result);
      if (result.error) return res.status(result.error === 'already_exists' ? 409 : 400).json(result);
      return res.status(201).json({ invitation: result });
    } catch (error) {
      if (['UsernameExistsException', 'AliasExistsException'].includes(error.name)) {
        return res.status(409).json({ error: 'already_exists' });
      }
      console.error('Staff invitation failed:', error.name || 'unknown_error');
      return res.status(503).json({ error: 'staff_invite_unavailable' });
    }
  });
  router.delete('/:id', async (req, res) => {
    if (typeof remove !== 'function') {
      return res.status(503).json({ error: 'staff_removal_unavailable' });
    }
    if (!/^[1-9]\d*$/.test(req.params.id ?? '')) {
      return res.status(400).json({ error: 'invalid_staff_member' });
    }
    try {
      const actor = getVerifiedStaff(res);
      const result = await remove({
        staffUserId: Number(req.params.id),
        actorId: actor.staffId,
        actorIsSuperAdmin: actor.isSuperAdmin === true,
      });
      if (result.error === 'not_found') return res.status(404).json(result);
      if (result.error === 'super_admin_protected') return res.status(403).json(result);
      if (result.error === 'cannot_remove_self' || result.error === 'last_admin') {
        return res.status(409).json(result);
      }
      if (result.error) return res.status(400).json(result);
      return res.json({ removed: result });
    } catch (error) {
      console.error('Staff removal failed:', error.name || 'unknown_error');
      return res.status(503).json({ error: 'staff_removal_unavailable' });
    }
  });
  router.patch('/:id/role', async (req, res) => {
    if (typeof updateRole !== 'function') {
      return res.status(503).json({ error: 'staff_role_update_unavailable' });
    }
    if (!/^[1-9]\d*$/.test(req.params.id ?? '')) {
      return res.status(400).json({ error: 'invalid_staff_member' });
    }
    try {
      const actor = getVerifiedStaff(res);
      const result = await updateRole({
        staffUserId: Number(req.params.id),
        role: req.body?.role,
        actorId: actor.staffId,
        actorIsSuperAdmin: actor.isSuperAdmin === true,
      });
      if (result.error === 'not_found') return res.status(404).json(result);
      if (result.error === 'super_admin_protected') return res.status(403).json(result);
      if (result.error === 'cannot_change_own_role' || result.error === 'last_admin') {
        return res.status(409).json(result);
      }
      if (result.error) return res.status(400).json(result);
      return res.json({ member: result });
    } catch (error) {
      console.error('Staff role update failed:', error.name || 'unknown_error');
      return res.status(503).json({ error: 'staff_role_update_unavailable' });
    }
  });
  router.patch('/:id', async (req, res) => {
    if (typeof updateMember !== 'function') {
      return res.status(503).json({ error: 'staff_update_unavailable' });
    }
    if (!/^[1-9]\d*$/.test(req.params.id ?? '')) {
      return res.status(400).json({ error: 'invalid_staff_member' });
    }
    try {
      const actor = getVerifiedStaff(res);
      const result = await updateMember({
        staffUserId: Number(req.params.id),
        name: req.body?.name,
        email: req.body?.email,
        role: req.body?.role,
        actorId: actor.staffId,
        actorIsSuperAdmin: actor.isSuperAdmin === true,
      });
      if (result.error === 'not_found') return res.status(404).json(result);
      if (result.error === 'super_admin_protected') return res.status(403).json(result);
      if (['cannot_edit_self', 'last_admin', 'already_exists'].includes(result.error)) {
        return res.status(409).json(result);
      }
      if (result.error) return res.status(400).json(result);
      return res.json({ member: result });
    } catch (error) {
      console.error('Staff member update failed:', error.name || 'unknown_error');
      return res.status(503).json({ error: 'staff_update_unavailable' });
    }
  });
  router.post('/:id/restore', async (req, res) => {
    if (typeof restore !== 'function') {
      return res.status(503).json({ error: 'staff_restore_unavailable' });
    }
    if (!/^[1-9]\d*$/.test(req.params.id ?? '')) {
      return res.status(400).json({ error: 'invalid_staff_member' });
    }
    try {
      const result = await restore({
        staffUserId: Number(req.params.id),
        actorId: getVerifiedStaff(res).staffId,
      });
      if (result.error === 'not_found') return res.status(404).json(result);
      if (result.error === 'restore_unavailable') return res.status(409).json(result);
      if (result.error) return res.status(400).json(result);
      return res.json({ member: result });
    } catch (error) {
      console.error('Staff restore failed:', error.name || 'unknown_error');
      return res.status(503).json({ error: 'staff_restore_unavailable' });
    }
  });
  return router;
}
