import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { database } from './lib/database.js';
import { publicRouter } from './routes/public.js';
import { adminRouter } from './routes/admin.js';
import { fieldRouter } from './routes/field.js';
import { createFieldReviewRouter } from './routes/field-review.js';
import { readApprovedFieldMap, readApprovedVisitMetric } from './lib/public-field-reports.js';
import { createCrmRouter, createInquiryRouter } from './routes/crm.js';
import { createStaffIdentityAdapter } from './lib/staff-identity.js';
import { createStaffSessionIdentityVerifier } from './lib/staff-session.js';
import { createStaffLoginRouter } from './routes/staff-login.js';
import { createStaffSessionRouter } from './routes/staff-session.js';

const clientDist = fileURLToPath(new URL('../client/dist/', import.meta.url));

export function createApp({ fieldReview, crm, staffAuth } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));
  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.get('/api/db-health', async (_req, res) => {
    try {
      await database().query('SELECT 1');
      res.json({ status: 'ok' });
    } catch (error) {
      console.error('Database health check failed:', error.message);
      res.status(503).json({ status: 'unavailable' });
    }
  });
  const verifyStaff = staffAuth ? createStaffIdentityAdapter(
    staffAuth.pool,
    createStaffSessionIdentityVerifier(staffAuth.sessionStore,
      { origin: staffAuth.origin, csrfSecret: staffAuth.csrfSecret }),
  ) : null;
  if (staffAuth) {
    app.use('/api/auth', createStaffLoginRouter({ oauthStore: staffAuth.oauthStore,
      provider: staffAuth.provider, sessionStore: staffAuth.sessionStore,
      loginLimiter: staffAuth.loginLimiter }));
    app.use('/api/staff', createStaffSessionRouter({ pool: staffAuth.pool,
      store: staffAuth.sessionStore, origin: staffAuth.origin, csrfSecret: staffAuth.csrfSecret }));
  }
  // Production opts in only after the intake migration, abuse controls and staff session handoff are ready.
  if (crm?.intakeEnabled) app.use('/api/inquiries', createInquiryRouter(crm.pool, crm.rateLimiter));
  else app.get('/api/inquiries/status', (_req, res) => {
    res.set('Cache-Control', 'no-store').json({ available: false });
  });
  if (crm && (verifyStaff || crm.verifyStaff)) {
    app.use('/api/admin/crm', createCrmRouter(crm.pool, verifyStaff || crm.verifyStaff));
  }
  // Wire up after the real session/MFA adapter and reviewed migrations are ready.
  if (fieldReview) {
    app.use('/api/admin', createFieldReviewRouter(fieldReview.pool, verifyStaff || fieldReview.verifyStaff));
    app.get('/api/public/overview', async (_req, res) => {
      res.set('Cache-Control', 'no-store');
      res.json(await readApprovedVisitMetric(fieldReview.pool));
    });
    app.get('/api/public/map', async (_req, res) => {
      res.set('Cache-Control', 'no-store');
      res.json(await readApprovedFieldMap(fieldReview.pool));
    });
  }
  app.use('/api/public', publicRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/field', fieldRouter);
  app.use('/api', (_req, res) => res.status(404).json({ error: 'not_found' }));
  app.use(express.static(clientDist));
  app.get('/{*path}', (_req, res) => res.sendFile('index.html', { root: clientDist }));
  return app;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 3000;
  createApp().listen(port, () => console.log('Listening on ' + port));
}
