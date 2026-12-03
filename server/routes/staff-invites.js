import { Router } from 'express';
import { getVerifiedStaff, requireStaffRoles } from '../lib/staff-access.js';

export function createStaffInviteRouter(pool, verifyStaff, invite) {
  if (typeof verifyStaff !== 'function' || typeof invite !== 'function') {
    throw new TypeError('Verified staff and an invitation service are required');
  }
  const router = Router();
  router.use(verifyStaff, requireStaffRoles('admin'));
  router.get('/', async (_req, res) => {
    try {
      const { rows } = await pool.query(`SELECT staff_email AS email, staff_name AS name,
        access_role AS role FROM staff_user WHERE auth_subject IS NOT NULL
        ORDER BY staff_name, staff_user_id`);
      return res.json({ staff: rows });
    } catch {
      return res.status(503).json({ error: 'staff_list_unavailable' });
    }
  });
  router.post('/', async (req, res) => {
    try {
      const result = await invite({ ...req.body, actorId: getVerifiedStaff(res).staffId });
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
  return router;
}
