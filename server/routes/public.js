import { Router } from 'express';

export const publicRouter = Router();

// Until approved field reports exist, return an explicit empty state. Never invent impact figures.
publicRouter.get('/overview', (_req, res) => {
  res.json({ status: 'awaiting_approved_reports', asOf: null, metrics: [] });
});
