import { Router } from 'express';

export const adminRouter = Router();

// Keep staff data closed until real MFA, sessions, and role checks are integrated.
adminRouter.use((_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.status(503).json({ error: 'staff_auth_not_configured' });
});
