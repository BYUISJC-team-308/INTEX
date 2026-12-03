import { database } from './database.js';
import { createPostgresInquiryRateLimiter } from './inquiry-rate-limit.js';
import { createInquiryNotificationOutbox } from './inquiry-outbox.js';
import { createInquirySesTransport } from './inquiry-ses.js';

// Public intake is an explicit production rollout step. A partial configuration
// fails at startup instead of exposing an unprotected form.
export function createInquiryRuntimeOptions(env = process.env, getDatabase = database,
  { createTransport = createInquirySesTransport } = {}) {
  const notificationsEnabled = env.INTEX_ENABLE_INQUIRY_NOTIFICATIONS === 'true';
  if (env.INTEX_ENABLE_CRM_INTAKE !== 'true') {
    if (notificationsEnabled) throw new TypeError('Inquiry notifications require enabled CRM intake');
    return {};
  }
  if (typeof env.INQUIRY_RATE_LIMIT_KEY !== 'string'
    || Buffer.byteLength(env.INQUIRY_RATE_LIMIT_KEY, 'utf8') < 32) {
    throw new TypeError('INQUIRY_RATE_LIMIT_KEY must be at least 32 bytes');
  }
  const pool = getDatabase();
  const options = {
    crm: {
      pool,
      intakeEnabled: true,
      notificationsEnabled,
      rateLimiter: createPostgresInquiryRateLimiter(pool, { secret: env.INQUIRY_RATE_LIMIT_KEY }),
    },
  };
  if (notificationsEnabled) {
    const fromEmail = env.INQUIRY_FROM_EMAIL;
    const senderDomain = env.INQUIRY_SENDER_DOMAIN;
    if (typeof senderDomain !== 'string' || !/^[a-z0-9]+(?:[.-][a-z0-9]+)+$/u.test(senderDomain)
      || typeof fromEmail !== 'string' || !fromEmail.endsWith(`@${senderDomain}`)) {
      throw new TypeError('Inquiry sender must use the verified sender domain');
    }
    options.inquiryNotifications = {
      outbox: createInquiryNotificationOutbox(pool, { transport: createTransport({
        region: env.AWS_REGION || env.AWS_DEFAULT_REGION, fromEmail,
      }) }),
    };
  }
  return options;
}
