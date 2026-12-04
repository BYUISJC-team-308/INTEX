import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApp } from '../index.js';
import { createRuntimeAppOptions } from './runtime-config.js';

const mockPool = {
  query: async () => ({ rows: [] }),
  connect: async () => ({ query: async () => ({ rows: [] }), release() {} }),
};

const validStaffEnv = {
  INTEX_ENABLE_STAFF_AUTH: 'true',
  STAFF_SESSION_ORIGIN: 'https://intex.3-08.is404.net',
  STAFF_CSRF_SECRET: 'c'.repeat(32),
  COGNITO_USER_POOL_ID: 'us-west-2_R3bK8iICf',
  COGNITO_CLIENT_ID: '45i7motb84dgnoq044pre4k038',
  COGNITO_DOMAIN: 'intex-team308-staff-272175291884.auth.us-west-2.amazoncognito.com',
  COGNITO_REDIRECT_URI: 'https://intex.3-08.is404.net/api/auth/callback',
};

test('default environment leaves all opt-in runtime features disabled', () => {
  let dbCalled = false;
  const options = createRuntimeAppOptions({}, { getDatabase: () => { dbCalled = true; return mockPool; } });
  assert.deepEqual(options, {});
  assert.equal(dbCalled, false);
});

test('enables mobile reports independently of browser staff login', async (t) => {
  const options = createRuntimeAppOptions({
    MOBILE_REPORT_SYNC_ENABLED: 'true',
    MOBILE_COGNITO_USER_POOL_ID: 'us-west-2_TestPool',
    MOBILE_COGNITO_APP_CLIENT_ID: 'TestMobileClient',
  }, { getDatabase: () => mockPool });

  assert.equal(options.staffAuth, undefined);
  assert.equal(options.mobileReports.pool, mockPool);
  const server = createApp(options).listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/field/reports`, { method: 'POST' });
  assert.equal(response.status, 401);
});

test('refuses staff routes without staff auth enabled', () => {
  assert.throws(
    () => createRuntimeAppOptions({ INTEX_ENABLE_FIELD_REVIEW: 'true' }, { getDatabase: () => mockPool }),
    /INTEX_ENABLE_STAFF_AUTH=true is required/,
  );
  assert.throws(
    () => createRuntimeAppOptions({ INTEX_ENABLE_CRM: 'true' }, { getDatabase: () => mockPool }),
    /INTEX_ENABLE_STAFF_AUTH=true is required/,
  );
  assert.throws(
    () => createRuntimeAppOptions({ INTEX_ENABLE_WEBSITE_CONTENT: 'true' }, { getDatabase: () => mockPool }),
    /INTEX_ENABLE_STAFF_AUTH=true is required/,
  );
  assert.throws(
    () => createRuntimeAppOptions({ INTEX_ENABLE_WEBSITE_STORIES: 'true' }, { getDatabase: () => mockPool }),
    /INTEX_ENABLE_STAFF_AUTH=true is required/,
  );
  assert.throws(
    () => createRuntimeAppOptions({ INTEX_ENABLE_STAFF_INVITES: 'true' }, { getDatabase: () => mockPool }),
    /INTEX_ENABLE_STAFF_AUTH=true is required/,
  );
});

test('rejects partial or non-HTTPS staff auth configuration', () => {
  assert.throws(
    () => createRuntimeAppOptions({ ...validStaffEnv, STAFF_SESSION_ORIGIN: 'http://intex.3-08.is404.net' }, { getDatabase: () => mockPool }),
    /https:\/\//,
  );
  assert.throws(
    () => createRuntimeAppOptions({ ...validStaffEnv, STAFF_SESSION_ORIGIN: 'https://intex.3-08.is404.net/admin' }, { getDatabase: () => mockPool }),
    /path, query, or trailing slash/,
  );
  assert.throws(
    () => createRuntimeAppOptions({ ...validStaffEnv, STAFF_CSRF_SECRET: 'short' }, { getDatabase: () => mockPool }),
    /STAFF_CSRF_SECRET must be at least 32 bytes/,
  );
  assert.throws(
    () => createRuntimeAppOptions({ ...validStaffEnv, COGNITO_USER_POOL_ID: '' }, { getDatabase: () => mockPool }),
    /Valid Cognito pool/,
  );
});

test('requires rate-limit secret when public inquiry intake is enabled', () => {
  assert.throws(
    () => createRuntimeAppOptions({ INTEX_ENABLE_CRM_INTAKE: 'true' }, { getDatabase: () => mockPool }),
    /INQUIRY_RATE_LIMIT_KEY must be at least 32 bytes/,
  );
});

test('mounts opted-in website pages alongside the other staff routes', async (t) => {
  const options = createRuntimeAppOptions(
    {
      ...validStaffEnv,
      INTEX_ENABLE_FIELD_REVIEW: 'true',
      INTEX_ENABLE_CRM: 'true',
      INTEX_ENABLE_WEBSITE_CONTENT: 'true',
      INTEX_ENABLE_WEBSITE_STORIES: 'true',
      INTEX_ENABLE_CRM_INTAKE: 'true',
      INQUIRY_RATE_LIMIT_KEY: 'r'.repeat(32),
    },
    { getDatabase: () => mockPool },
  );

  assert.equal(options.staffAuth.pool, mockPool);
  assert.equal(options.staffAuth.origin, validStaffEnv.STAFF_SESSION_ORIGIN);
  assert.equal(typeof options.staffAuth.sessionStore.issue, 'function');
  assert.equal(typeof options.staffAuth.oauthStore.start, 'function');
  assert.equal(typeof options.staffAuth.loginLimiter.consume, 'function');
  assert.equal(typeof options.staffAuth.provider.authorizeUrl, 'function');
  assert.deepEqual(options.fieldReview, { pool: mockPool });
  assert.equal(options.crm.pool, mockPool);
  assert.equal(options.crm.intakeEnabled, true);
  assert.equal(typeof options.crm.rateLimiter.consume, 'function');
  assert.deepEqual(options.websiteContent, { pool: mockPool });
  assert.deepEqual(options.websiteStories, { pool: mockPool });

  const server = createApp(options).listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  const publicContent = await fetch(base + '/api/public/site-content');
  assert.equal(publicContent.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await publicContent.json(), { changes: {} });
  const response = await fetch(base + '/api/admin/site-content');
  assert.equal(response.status, 401);
  assert.equal(createRuntimeAppOptions(validStaffEnv, { getDatabase: () => mockPool }).websiteContent, undefined);
});

test('staff invitations remain off until explicitly enabled with staff authentication', () => {
  assert.equal(createRuntimeAppOptions(validStaffEnv, { getDatabase: () => mockPool }).staffInvites, undefined);
  const options = createRuntimeAppOptions({ ...validStaffEnv, INTEX_ENABLE_STAFF_INVITES: 'true' },
    { getDatabase: () => mockPool });
  assert.equal(options.staffInvites.pool, mockPool);
  assert.equal(typeof options.staffInvites.invite, 'function');
});

test('university board and public intake opt in via INTEX_ENABLE_UNIVERSITY with staff auth', () => {
  assert.throws(
    () => createRuntimeAppOptions({ INTEX_ENABLE_UNIVERSITY: 'true' }, { getDatabase: () => mockPool }),
    /INTEX_ENABLE_STAFF_AUTH=true is required/,
  );
  const options = createRuntimeAppOptions(
    {
      ...validStaffEnv,
      INTEX_ENABLE_CRM_INTAKE: 'true',
      INTEX_ENABLE_UNIVERSITY: 'true',
      INQUIRY_RATE_LIMIT_KEY: 'r'.repeat(32),
    },
    { getDatabase: () => mockPool },
  );
  assert.equal(options.university.pool, mockPool);
  assert.equal(options.university.intakeEnabled, true);
  assert.equal(typeof options.university.rateLimiter.consume, 'function');
});

test('TA sign-in has a different provider and only mounts within the access window', () => {
  const ta = {
    userPoolId: 'us-west-2_TA', clientId: 'temporaryTaClient',
    domain: 'int-ex-ta.auth.us-west-2.amazoncognito.com',
    subject: '12345678-1234-1234-1234-123456789abc',
    expiresAt: new Date(Date.now() + 60_000).toISOString(),
  };
  const configure = (grant) => createRuntimeAppOptions({
    ...validStaffEnv, INTEX_TEMPORARY_TA_ACCESS: JSON.stringify(grant),
  }, { getDatabase: () => mockPool }).staffAuth;
  const { provider, temporaryTaProvider } = configure(ta);
  assert.equal(new URL(provider.authorizeUrl({})).hostname, validStaffEnv.COGNITO_DOMAIN);
  assert.equal(new URL(temporaryTaProvider.authorizeUrl({})).searchParams.get('redirect_uri'),
    'https://intex.3-08.is404.net/api/auth/ta/callback');
  assert.equal(configure({ ...ta, expiresAt: '2000-01-01T00:00:00.000Z' }).temporaryTaProvider, undefined);
  assert.throws(() => configure({ ...ta, userPoolId: validStaffEnv.COGNITO_USER_POOL_ID }), /separate pool/u);
  assert.throws(() => configure({ ...ta, expiresAt: new Date(Date.now() + 8 * 86_400_000).toISOString() }), /seven days/u);
});
