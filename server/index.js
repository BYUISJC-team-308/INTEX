import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { database } from './lib/database.js';
import { publicRouter } from './routes/public.js';
import { adminRouter } from './routes/admin.js';
import { fieldRouter } from './routes/field.js';
import { createMobileReportRouter } from './routes/mobile-reports.js';
import { createFieldReviewRouter } from './routes/field-review.js';
import { readApprovedFieldMap, readApprovedPillarResults, readApprovedVisitMetric } from './lib/public-field-reports.js';
import { createCrmRouter, createInquiryRouter } from './routes/crm.js';
import { createPublicBusinessesRouter } from './routes/businesses.js';
import {
  createPublicUniversityProjectsRouter,
  createPublicUniversityRouter,
  createStaffUniversityRouter,
} from './routes/university.js';
import { createStaffIdentityAdapter } from './lib/staff-identity.js';
import { createStaffSessionIdentityVerifier } from './lib/staff-session.js';
import { createStaffLoginRouter } from './routes/staff-login.js';
import { createStaffSessionRouter } from './routes/staff-session.js';
import { createStaffInviteRouter } from './routes/staff-invites.js';
import { createWebsiteContentRouter, readPublishedContent } from './routes/website-content.js';
import { createPublicStoryRouter, createWebsiteStoryRouter } from './routes/website-stories.js';
import { createAiRouter } from './routes/ai.js';
import { createRuntimeAppOptions } from './lib/runtime-config.js';
import { startInquiryNotificationWorker } from './lib/inquiry-worker.js';
import { createSecurityHeadersMiddleware } from './lib/security-headers.js';

const clientDist = fileURLToPath(new URL('../client/dist/', import.meta.url));

export function createApp({ fieldReview, crm, businesses, university, staffAuth, staffInvites, staffRehearsal, healthPool, websiteContent, websiteStories, mobileReports, aiAssistant } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(createSecurityHeadersMiddleware({ enforceCsp: false }));
  app.use(express.json({ limit: '1mb' }));
  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  if (staffRehearsal) app.use('/api/staff-auth', staffRehearsal);
  else app.get('/api/staff-auth/session', (_req, res) => {
    res.set('Cache-Control', 'no-store').json({ available: false });
  });
  app.get('/api/db-health', async (_req, res) => {
    try {
      await (healthPool ?? database()).query('SELECT 1');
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
  if (staffInvites) {
    if (!verifyStaff) throw new TypeError('Staff invitations require active staff authentication');
    app.use('/api/admin/staff', createStaffInviteRouter(staffInvites.pool, verifyStaff, staffInvites.invite, {
      remove: staffInvites.remove,
      updateRole: staffInvites.updateRole,
      updateMember: staffInvites.updateMember,
      restore: staffInvites.restore,
    }));
  } else app.use('/api/admin/staff', (_req, res) => res.set('Cache-Control', 'no-store')
    .status(503).json({ error: 'staff_invites_not_configured' }));
  const verifyContent = websiteContent && (verifyStaff || websiteContent.verifyStaff);
  if (verifyContent) {
    app.use('/api/admin/site-content', createWebsiteContentRouter(websiteContent.pool, verifyContent));
    app.get('/api/public/site-content', async (_req, res) => {
      res.set('Cache-Control', 'no-store').json(await readPublishedContent(websiteContent.pool));
    });
  } else {
    app.get('/api/public/site-content', (_req, res) => res.set('Cache-Control', 'no-store').json({ changes: {} }));
  }
  const verifyStories = websiteStories && (verifyStaff || websiteStories.verifyStaff);
  if (verifyStories) {
    app.use('/api/admin/stories', createWebsiteStoryRouter(websiteStories.pool, verifyStories));
    app.use('/api/public/stories', createPublicStoryRouter(websiteStories.pool));
  } else {
    app.get('/api/admin/stories', (_req, res) => res.set('Cache-Control', 'no-store')
      .status(503).json({ error: 'story_storage_not_configured' }));
    app.get('/api/public/stories', (_req, res) => res.set('Cache-Control', 'no-store').json({ available: false }));
  }
  // Production opts in only after the intake migration, abuse controls and staff session handoff are ready.
  if (crm?.intakeEnabled) app.use('/api/inquiries', createInquiryRouter(crm.pool, crm.rateLimiter,
    { notificationsEnabled: crm.notificationsEnabled }));
  else app.get('/api/inquiries/status', (_req, res) => {
    res.set('Cache-Control', 'no-store').json({ available: false });
  });
  if (crm && (verifyStaff || crm.verifyStaff)) {
    app.use('/api/admin/crm', createCrmRouter(crm.pool, verifyStaff || crm.verifyStaff,
      { notificationsEnabled: crm.notificationsEnabled }));
  }
  if (aiAssistant && (verifyStaff || aiAssistant.verifyStaff)) {
    app.use('/api/admin/ai', createAiRouter(aiAssistant.pool, verifyStaff || aiAssistant.verifyStaff, {
      aiService: aiAssistant.aiService,
      sendEmail: aiAssistant.sendEmail,
      enabled: aiAssistant.enabled,
    }));
  }
  app.use('/api/public/businesses', createPublicBusinessesRouter(businesses));
  const verifyUniversity = university && (verifyStaff || university.verifyStaff);
  // Enable public university intake only with the reviewed staff adapter and deployment abuse controls.
  if (verifyUniversity && university.intakeEnabled) {
    app.use('/api/public/university', createPublicUniversityRouter(university.pool));
  } else {
    app.get('/api/public/university/problems', (_req, res) => {
      res.set('Cache-Control', 'no-store').json({ available: false, problems: [] });
    });
  }
  app.use('/api/public/university', createPublicUniversityProjectsRouter({
    pool: university?.pool ?? null,
    intakeEnabled: Boolean(verifyUniversity && university?.intakeEnabled),
    rateLimiter: university?.rateLimiter ?? crm?.rateLimiter ?? null,
    includeSamples: university?.includeSamples,
    nodeEnv: university?.nodeEnv,
    onApplicationSaved: university?.onApplicationSaved ?? null,
  }));
  if (verifyUniversity) {
    app.use('/api/admin/university', createStaffUniversityRouter(university.pool, verifyUniversity));
  }
  // Wire up after the real session/MFA adapter and reviewed migrations are ready.
  if (fieldReview) {
    app.use('/api/admin', createFieldReviewRouter(
      fieldReview.pool, verifyStaff || fieldReview.verifyStaff, { mobilePool: mobileReports?.pool },
    ));
    app.get('/api/public/overview', async (_req, res) => {
      res.set('Cache-Control', 'no-store');
      res.json(await readApprovedVisitMetric(fieldReview.pool));
    });
    app.get('/api/public/map', async (_req, res) => {
      res.set('Cache-Control', 'no-store');
      res.json(await readApprovedFieldMap(fieldReview.pool));
    });
    app.get('/api/public/pillars', async (_req, res) => {
      res.set('Cache-Control', 'no-store');
      res.json(await readApprovedPillarResults(fieldReview.pool));
    });
  }
  app.use('/api/public', publicRouter);
  app.use('/api/admin', adminRouter);
  if (mobileReports) {
    const { pool, verifyIdentity } = mobileReports;
    if (verifyStaff) app.use('/api/field/web', createMobileReportRouter(pool, verifyStaff, { requireOwner: true }));
    app.use('/api/field', createMobileReportRouter(pool, createStaffIdentityAdapter(pool, verifyIdentity)));
  }
  app.use('/api/field', fieldRouter);
  app.use('/api', (_req, res) => res.status(404).json({ error: 'not_found' }));
  app.get('/field', (req, res, next) => {
    if (req.path.endsWith('/')) return next();
    return res.redirect(308, '/field/');
  });
  app.use(express.static(clientDist));
  app.get('/{*path}', (_req, res) => res.sendFile('index.html', { root: clientDist }));
  return app;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 3000;
  const options = createRuntimeAppOptions();
  createApp(options).listen(port, () => console.log('Listening on ' + port));
  if (options.inquiryNotifications) startInquiryNotificationWorker(options.inquiryNotifications.outbox);
}
