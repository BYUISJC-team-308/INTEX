import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApp } from '../index.js';
import { setVerifiedStaff } from '../lib/staff-access.js';
import {
  projectPublicBusiness,
  projectPublicUniversityProject,
} from '../lib/public-catalog-seed.js';
import {
  parseTeamMembers,
  planUniversityApplicationNotifications,
  validateUniversityApplication,
} from '../lib/university-application.js';
import { parseProjectNumericId } from './university.js';

function validApplicationPayload(overrides = {}) {
  return {
    project_id: 'wash-maintenance-checklist',
    team_name: 'Pacific Builders Team',
    university_program: 'BYU Information Systems',
    lead_name: 'Sina T.',
    lead_email: 'Sina.T@Example.EDU',
    team_members: 'Tolu M. - Android developer\nKeni R. (Field testing)',
    advisor_course: 'IS 401 Capstone',
    approach: 'Build a small offline checklist using plain HTML/JS that syncs in small JSON payloads.',
    experience: 'Built offline survey forms for a student clinic.',
    timeline: 'Week 1: workflow; Week 3: offline prototype; Week 5: handoff guide.',
    funding_request: 'SBD 2,400 for two budget Android test phones and SIM data testing.',
    local_fit: 'Under 200 KB total payload, zero video, local IndexedDB storage with manual sync.',
    consent_contact: true,
    newsletter_opt_in: false,
    website_url: '',
    form_started_at: Date.now() - 5000,
    ...overrides,
  };
}

test('projectPublicBusiness hides unapproved entries, withdrawn or minor-unconsented photos, and keeps null unknowns honest', () => {
  const unapproved = projectPublicBusiness({
    slug: 'secret-draft',
    name: 'Unapproved draft',
    status: 'planning',
    summary: 'Internal draft',
    locationDescription: 'Honiara',
    howItWorks: 'Draft',
    approved: false,
    publishedAt: null,
  });
  assert.equal(unapproved, null);

  const projected = projectPublicBusiness({
    slug: 'cafe-shave-ice',
    name: 'Café and shave ice shop',
    status: 'planning',
    pillar: 'Job creation',
    summary: 'Led by the women team.',
    locationDescription: 'Honiara (location being finalized)',
    startDate: null,
    employeesCount: null,
    employeesAsOf: null,
    howItWorks: 'A job first, then a business.',
    monthlyRevenueSbd: null,
    monthlyCostsSbd: null,
    financialsAsOf: null,
    createdByStaffId: 99,
    approved: true,
    publishedAt: '2026-12-02T00:00:00.000Z',
    photos: [
      { url: '/ok.webp', alt: 'Crew', consentId: 'C-1', approved: true, withdrawnAt: null, isMinor: false },
      { url: '/withdrawn.webp', alt: 'Old', consentId: 'C-2', approved: true, withdrawnAt: '2026-12-02T01:00:00Z', isMinor: false },
      { url: '/child-no-guardian.webp', alt: 'Child', consentId: 'C-3', approved: true, withdrawnAt: null, isMinor: true, guardianConsentRecorded: false },
      { url: '/unapproved.webp', alt: 'Pending', consentId: 'C-4', approved: false, withdrawnAt: null, isMinor: false },
    ],
    updates: [
      { date: '2026-12-01', summary: 'Lease quotes gathered.', approved: true, publishedAt: '2026-12-01T10:00:00Z' },
      { date: '2026-12-02', summary: 'Internal note.', approved: false, publishedAt: null },
    ],
  });

  assert.equal(projected.startDate, null);
  assert.equal(projected.employeesCount, null);
  assert.equal(projected.selfSustainingProgress.stageCode, 'planning');
  assert.equal(projected.selfSustainingProgress.stageNumber, 2);
  assert.equal(projected.selfSustainingProgress.financials, null);
  assert.equal('createdByStaffId' in projected, false);
  assert.deepEqual(projected.photos, [{ url: '/ok.webp', alt: 'Crew', caption: null, consentId: 'C-1' }]);
  assert.deepEqual(projected.updates, [{ date: '2026-12-01', summary: 'Lease quotes gathered.' }]);
});

test('public businesses API serves seeded pilot profiles honestly and 404s unknown slugs', async (t) => {
  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}/api/public/businesses`;

  const listRes = await fetch(base);
  assert.equal(listRes.status, 200);
  const listBody = await listRes.json();
  assert.equal(listBody.businesses.length, 3);
  const her = listBody.businesses.find((item) => item.slug === 'her-project');
  assert.equal(her.status, 'exploring');
  assert.equal(her.statusLabel, 'In exploration');
  assert.equal(her.employeesCount, null);
  assert.equal(her.startDate, null);

  const detailRes = await fetch(`${base}/cafe-shave-ice`);
  assert.equal(detailRes.status, 200);
  const detailBody = await detailRes.json();
  assert.equal(detailBody.business.slug, 'cafe-shave-ice');
  assert.equal(detailBody.business.selfSustainingProgress.financials, null);

  assert.equal((await fetch(`${base}/does-not-exist`)).status, 404);
});

test('university projects strictly exclude sample records in production and fail closed on application writes without DB intake', async (t) => {
  const sampleProject = projectPublicUniversityProject(
    {
      slug: 'sample-one',
      title: 'Sample',
      problemDescription: 'Demo',
      status: 'open',
      isSample: true,
      approved: true,
      publishedAt: '2026-12-02T00:00:00Z',
    },
    { includeSamples: false }
  );
  assert.equal(sampleProject, null);

  const prodServer = createApp({ university: { nodeEnv: 'production' } }).listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => prodServer.close(resolve)));
  await once(prodServer, 'listening');
  const prodBase = `http://127.0.0.1:${prodServer.address().port}/api/public/university`;

  const prodList = await fetch(`${prodBase}/projects`).then((res) => res.json());
  assert.deepEqual(prodList, { available: false, intakeAvailable: false, sampleMode: false, projects: [] });
  assert.equal((await fetch(`${prodBase}/projects/sample-offline-field-checklist`)).status, 404);

  const blockedSubmit = await fetch(`${prodBase}/projects/sample-offline-field-checklist/applications`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': 'retry-key-1234567890' },
    body: JSON.stringify(validApplicationPayload()),
  });
  assert.equal(blockedSubmit.status, 503);
});

test('university application validation enforces all required fields, team parsing, timing guard, honeypot, and S7 notification plan', () => {
  const members = parseTeamMembers('1. Ana B. - Designer\n2. Jo K. (Backend)');
  assert.deepEqual(members, [
    { memberName: 'Ana B.', memberRole: 'Designer', displayOrder: 1 },
    { memberName: 'Jo K.', memberRole: 'Backend', displayOrder: 2 },
  ]);

  const missing = validateUniversityApplication({ consent_contact: false });
  assert.equal(missing.valid, false);
  for (const field of [
    'project_id', 'team_name', 'university_program', 'lead_name', 'lead_email',
    'team_members', 'approach', 'timeline', 'funding_request', 'local_fit', 'consent_contact',
  ]) {
    assert.ok(missing.fieldErrors[field], `Expected error for ${field}`);
  }

  const tooFast = validateUniversityApplication(validApplicationPayload({ form_started_at: Date.now() - 200 }));
  assert.equal(tooFast.valid, false);
  assert.equal(tooFast.tooFast, true);

  const honeypot = validateUniversityApplication(validApplicationPayload({ website_url: 'http://spam.example' }));
  assert.equal(honeypot.valid, true);
  assert.equal(honeypot.honeypot, true);

  const valid = validateUniversityApplication(validApplicationPayload());
  assert.equal(valid.valid, true);
  assert.equal(valid.data.leadEmail, 'sina.t@example.edu');
  assert.equal(valid.data.teamMembers.length, 2);

  const notices = planUniversityApplicationNotifications({
    applicationId: '42',
    submitterEmail: 'sina.t@example.edu',
    assignedStaffId: 'staff-1',
    assignedStaffEmail: 'reviewer@example.org',
  });
  assert.equal(notices.length, 2);
  assert.equal(notices[0].key, 'university-application:42:acknowledgment');
  assert.ok(!notices[1].text.includes('Pacific Builders'));
});

test('university application endpoint enforces rate limiting (429), limiter errors (503), and persists normalized records with retry replay', async (t) => {
  const queries = [];
  const savedNotifications = [];
  let retrySeen = false;
  let rateMode = 'allow';

  const fakePool = {
    async connect() {
      return {
        async query(sql, params = []) {
          queries.push({ sql, params });
          if (sql.includes('WHERE retry_key = $1')) {
            return { rows: retrySeen ? [{ id: 77 }] : [] };
          }
          if (sql.includes('FROM university_problem') && sql.includes('FOR SHARE')) {
            if (params[0] === 'closed-project') return { rows: [] };
            return { rows: [{ id: 12 }] };
          }
          if (sql.includes('INSERT INTO university_application (')) {
            retrySeen = true;
            return { rows: [{ id: 77 }] };
          }
          return { rows: [] };
        },
        release() {},
      };
    },
    async query() {
      return { rows: [] };
    },
  };

  const fakeRateLimiter = {
    async consume() {
      if (rateMode === 'limit') return { allowed: false, retryAfterMs: 42_000 };
      if (rateMode === 'error') throw new Error('store unavailable');
      return { allowed: true, retryAfterMs: 0 };
    },
  };

  const server = createApp({
    university: {
      pool: fakePool,
      intakeEnabled: true,
      rateLimiter: fakeRateLimiter,
      verifyStaff(_req, res, next) {
        setVerifiedStaff(res, { staffId: 'test-staff', role: 'admin', sessionActive: true, mfaComplete: true });
        next();
      },
      onApplicationSaved(info) {
        savedNotifications.push(info);
      },
    },
  }).listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  const endpoint = `http://127.0.0.1:${server.address().port}/api/public/university/projects/wash-maintenance-checklist/applications`;

  // 1. Rate-limited submit returns 429 + Retry-After
  rateMode = 'limit';
  const limited = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': 'retry-key-limit-12345' },
    body: JSON.stringify(validApplicationPayload()),
  });
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('retry-after'), '42');

  // 2. Limiter failure fails closed with 503
  rateMode = 'error';
  const failedLimiter = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': 'retry-key-err-123456' },
    body: JSON.stringify(validApplicationPayload()),
  });
  assert.equal(failedLimiter.status, 503);

  // 3. Valid submit persists application ('new'), normalized team members, and status history
  rateMode = 'allow';
  const created = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': 'retry-key-ok-1234567' },
    body: JSON.stringify(validApplicationPayload()),
  });
  assert.equal(created.status, 201);
  assert.deepEqual(await created.json(), { received: true, status: 'new' });
  assert.equal(queries.filter((q) => q.sql.includes('INSERT INTO university_application_member')).length, 2);
  assert.equal(queries.filter((q) => q.sql.includes('INSERT INTO university_application_status_history')).length, 1);
  assert.equal(savedNotifications.length, 1);
  assert.equal(savedNotifications[0].applicationId, '77');

  // 4. Retry with same Idempotency-Key replays cleanly without duplicating
  const replay = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': 'retry-key-ok-1234567' },
    body: JSON.stringify(validApplicationPayload()),
  });
  assert.equal(replay.status, 200);
  assert.deepEqual(await replay.json(), { received: true, replay: true });
});

test('parseProjectNumericId resolves numeric IDs and synthesized problem-<id> slugs', () => {
  assert.equal(parseProjectNumericId('1'), 1);
  assert.equal(parseProjectNumericId('problem-1'), 1);
  assert.equal(parseProjectNumericId('PROBLEM-42'), 42);
  assert.equal(parseProjectNumericId('solar-pump-guide'), null);
  assert.equal(parseProjectNumericId('problem-0'), null);
  assert.equal(parseProjectNumericId('problem-2147483648'), null);
  assert.equal(parseProjectNumericId(''), null);
});
