import { Router } from 'express';

export const fieldRouter = Router();

// Field submissions must not be accepted without staff identity and durable sync semantics.
fieldRouter.use((_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.status(503).json({ error: 'field_auth_not_configured' });
});
