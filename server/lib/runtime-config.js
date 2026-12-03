import { database } from './database.js';
import { createCognitoStaffProvider } from './cognito-staff.js';
import { createInquiryRuntimeOptions } from './inquiry-runtime.js';
import { createMobileStaffVerifier } from './mobile-staff.js';
import { createStaffLoginRateLimiter } from './staff-login-rate-limit.js';
import { createStaffOauthStore } from './staff-oauth.js';
import { createStaffSessionStore } from './staff-session.js';
import { createStaffInviter, createStaffMemberUpdater, createStaffRemover, createStaffRestorer, createStaffRoleUpdater } from './staff-invites.js';
import { createAiService, createBedrockAiProvider } from './ai-provider.js';
import { createInquirySesTransport } from './inquiry-ses.js';

function isEnabled(value) {
  return value === 'true';
}

function requireOrigin(value) {
  if (typeof value !== 'string' || !value.startsWith('https://')) {
    throw new TypeError('STAFF_SESSION_ORIGIN must be an exact https:// origin');
  }
  const parsed = new URL(value);
  if (parsed.origin !== value) {
    throw new TypeError('STAFF_SESSION_ORIGIN must not include a path, query, or trailing slash');
  }
  return value;
}

function requireSecret(value, name) {
  if (typeof value !== 'string' || Buffer.byteLength(value, 'utf8') < 32) {
    throw new TypeError(`${name} must be at least 32 bytes`);
  }
  return value;
}

/**
 * Builds opt-in production dependencies for `createApp` from environment variables.
 * Composes `createInquiryRuntimeOptions` for public inquiry intake and leaves staff,
 * field-review, CRM, and website content routes closed unless explicitly enabled and completely configured.
 */
export function createRuntimeAppOptions(env = process.env, { getDatabase = database } = {}) {
  const staffAuthEnabled = isEnabled(env.INTEX_ENABLE_STAFF_AUTH);
  const fieldReviewEnabled = isEnabled(env.INTEX_ENABLE_FIELD_REVIEW);
  const crmEnabled = isEnabled(env.INTEX_ENABLE_CRM);
  const websiteContentEnabled = isEnabled(env.INTEX_ENABLE_WEBSITE_CONTENT);
  const websiteStoriesEnabled = isEnabled(env.INTEX_ENABLE_WEBSITE_STORIES);
  const staffInvitesEnabled = isEnabled(env.INTEX_ENABLE_STAFF_INVITES);

  if (!staffAuthEnabled && (fieldReviewEnabled || crmEnabled || websiteContentEnabled || websiteStoriesEnabled || staffInvitesEnabled)) {
    throw new TypeError('INTEX_ENABLE_STAFF_AUTH=true is required before enabling field review, CRM, website pages, or website stories');
  }

  const inquiryOptions = createInquiryRuntimeOptions(env, getDatabase);
  const options = { ...inquiryOptions };
  if (isEnabled(env.MOBILE_REPORT_SYNC_ENABLED)) {
    const verifyIdentity = createMobileStaffVerifier({
      userPoolId: env.MOBILE_COGNITO_USER_POOL_ID,
      clientId: env.MOBILE_COGNITO_APP_CLIENT_ID,
    });
    options.mobileReports = { pool: inquiryOptions.crm?.pool ?? getDatabase(), verifyIdentity };
  }
  if (!staffAuthEnabled) {
    return options;
  }

  const pool = inquiryOptions.crm?.pool ?? getDatabase();
  const origin = requireOrigin(env.STAFF_SESSION_ORIGIN);
  const csrfSecret = requireSecret(env.STAFF_CSRF_SECRET, 'STAFF_CSRF_SECRET');
  const provider = createCognitoStaffProvider({
    userPoolId: env.COGNITO_USER_POOL_ID,
    clientId: env.COGNITO_CLIENT_ID,
    domain: env.COGNITO_DOMAIN,
    redirectUri: env.COGNITO_REDIRECT_URI,
  });

  options.staffAuth = {
    pool,
    origin,
    csrfSecret,
    sessionStore: createStaffSessionStore(pool),
    oauthStore: createStaffOauthStore(pool),
    loginLimiter: createStaffLoginRateLimiter(pool),
    provider,
  };
  if (staffInvitesEnabled) {
    options.staffInvites = {
      pool,
      invite: createStaffInviter({ pool, userPoolId: env.COGNITO_USER_POOL_ID }),
      remove: createStaffRemover({ pool, userPoolId: env.COGNITO_USER_POOL_ID }),
      updateRole: createStaffRoleUpdater({ pool }),
      updateMember: createStaffMemberUpdater({ pool, userPoolId: env.COGNITO_USER_POOL_ID }),
      restore: createStaffRestorer({ pool, userPoolId: env.COGNITO_USER_POOL_ID }),
    };
  }

  if (fieldReviewEnabled) {
    options.fieldReview = { pool };
  }

  if (crmEnabled && !options.crm) {
    options.crm = { pool, intakeEnabled: false };
  }

  if (websiteContentEnabled) {
    options.websiteContent = { pool };
  }

  if (websiteStoriesEnabled) {
    options.websiteStories = { pool };
  }

  if (crmEnabled || options.crm) {
    const aiEnabled = isEnabled(env.INTEX_ENABLE_AI_ASSISTANCE);
    const aiService = aiEnabled
      ? createAiService({
          provider: createBedrockAiProvider({
            region: env.AWS_REGION || env.AWS_DEFAULT_REGION || 'us-west-2',
            modelId: env.AI_BEDROCK_MODEL_ID || undefined,
          }),
        })
      : null;
    const sendEmail = isEnabled(env.INTEX_ENABLE_INQUIRY_NOTIFICATIONS) && env.INQUIRY_FROM_EMAIL
      ? createInquirySesTransport({
          region: env.AWS_REGION || env.AWS_DEFAULT_REGION || 'us-west-2',
          fromEmail: env.INQUIRY_FROM_EMAIL,
        }).send
      : null;
    options.aiAssistant = { pool, enabled: aiEnabled, aiService, sendEmail };
  }

  return options;
}
