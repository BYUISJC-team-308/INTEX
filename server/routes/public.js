import { Router } from 'express';

export const publicRouter = Router();
publicRouter.get('/pillars', (_req, res) => res.json({ pillars: {} }));

// Until approved field reports exist, return an explicit empty state. Never invent impact figures.
publicRouter.get('/overview', (_req, res) => {
  res.json({ status: 'awaiting_approved_reports', asOf: null, metrics: [] });
});

// M6 shell: the approved, consent-safe projection needs the agreed field schema
// and Bryce's review workflow. Do not substitute private field rows here.
publicRouter.get('/map', (_req, res) => {
  res.json({ status: 'awaiting_approved_reports', asOf: null, entries: [] });
});
