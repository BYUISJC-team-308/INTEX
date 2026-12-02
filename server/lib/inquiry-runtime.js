import { database } from './database.js';
import { createPostgresInquiryRateLimiter } from './inquiry-rate-limit.js';

// Public intake is an explicit production rollout step. A partial configuration
// fails at startup instead of exposing an unprotected form.
export function createInquiryRuntimeOptions(env = process.env, getDatabase = database) {
  if (env.INTEX_ENABLE_CRM_INTAKE !== 'true') return {};
  if (typeof env.INQUIRY_RATE_LIMIT_KEY !== 'string'
    || Buffer.byteLength(env.INQUIRY_RATE_LIMIT_KEY, 'utf8') < 32) {
    throw new TypeError('INQUIRY_RATE_LIMIT_KEY must be at least 32 bytes');
  }
  const pool = getDatabase();
  return {
    crm: {
      pool,
      intakeEnabled: true,
      rateLimiter: createPostgresInquiryRateLimiter(pool, { secret: env.INQUIRY_RATE_LIMIT_KEY }),
    },
  };
}
