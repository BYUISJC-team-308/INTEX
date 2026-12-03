import { createHash } from 'node:crypto';
import { createInquiryNotificationOutbox } from './inquiry-outbox.js';
import { normalizeInquiryEmail } from './inquiry-protection.js';

const types = new Set(['donor', 'funder', 'university', 'business', 'volunteer_mentor', 'other']);
const organizations = { funder: 'Foundation', university: 'University', business: 'Business' };
const pillars = { education: 'Education', water_shelter: 'Basic Human Needs', jobs: 'Job Creation', not_sure: null };
const support = { funding: 'funding', student_projects: 'student projects', mentoring: 'mentoring', expertise: 'expertise', in_kind: 'in-kind' };
const ranges = new Set(['under_1k', '1k_5k', '5k_25k', '25k_plus', 'exploring']);

function readText(value, length, required = false) {
  if (value == null && !required) return null;
  if (typeof value !== 'string') throw new TypeError();
  const result = value.trim();
  if (result.length > length || result.includes('\0') || (required && !result)) throw new TypeError();
  return result || null;
}

function readOptions(values, options) {
  if (!Array.isArray(values) || !values.length || values.length > Object.keys(options).length
    || values.some((value) => typeof value !== 'string' || !Object.hasOwn(options, value))) throw new TypeError();
  return [...new Set(values)].sort().map((value) => options[value]).filter(Boolean);
}

export function parseInquiry(body) {
  if (!body || !types.has(body.inquiry_type) || body.consent_contact !== true
    || typeof body.newsletter_opt_in !== 'boolean'
    || (body.ai_use_consent !== undefined && typeof body.ai_use_consent !== 'boolean')
    || readText(body.website_url, 255)) throw new TypeError();
  const email = normalizeInquiryEmail(body.email);
  if (!email || !/^[^\s@]+@[^\s@]+$/u.test(email)) throw new TypeError();
  const type = body.inquiry_type;
  const organizationKind = Object.hasOwn(organizations, type) ? organizations[type] : null;
  const givingRange = type === 'donor' || type === 'funder' ? body.giving_range : null;
  if ((type === 'donor' || type === 'funder') && !ranges.has(givingRange)) throw new TypeError();
  return {
    type: type === 'volunteer_mentor' ? 'volunteer/mentor' : type,
    email,
    name: readText(body.name, 120, true),
    phone: readText(body.phone, 30),
    country: readText(body.country, 80, true),
    region: readText(body.state_province, 80) || 'Not specified',
    organizationKind,
    organization: organizationKind ? readText(body.organization_name, 150, true) : null,
    role: organizationKind ? readText(body.organization_role, 120, true) : null,
    program: type === 'university' ? readText(body.university_program, 150, true) : null,
    givingRange,
    pillars: readOptions(body.pillars, pillars),
    support: readOptions(body.support_types, support),
    message: readText(body.message, 4000, true),
    newsletter: body.newsletter_opt_in,
    aiUseConsent: body.ai_use_consent === true,
    source: readText(body.source_page, 255, true),
  };
}

export async function saveInquiry(pool, inquiry, retryKey, { notificationsEnabled = false } = {}) {
  const fingerprint = createHash('sha256').update(JSON.stringify(inquiry)).digest('hex');
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    // Make retries wait before any related rows are written, including retries with a changed email.
    await db.query('SELECT pg_advisory_xact_lock(40713, hashtext($1))', [retryKey]);
    const { rows: [prior] } = await db.query(
      'SELECT inquiry_id, request_fingerprint FROM inquiry WHERE retry_key = $1', [retryKey],
    );
    if (prior) {
      await db.query('COMMIT');
      return prior.request_fingerprint === fingerprint ? { id: prior.inquiry_id, replay: true } : null;
    }
    let { rows: [person] } = await db.query('SELECT supporter_id FROM supporter WHERE email = $1', [inquiry.email]);
    if (!person) {
      const { rows: [location] } = await db.query(`
        INSERT INTO country_state (country, state_province) VALUES ($1, $2)
        ON CONFLICT (country, state_province) DO UPDATE SET country = EXCLUDED.country
        RETURNING location_id
      `, [inquiry.country, inquiry.region]);
      // An unverified inquiry can link to an existing contact, but cannot edit its profile or preferences.
      const match = await db.query(`
        INSERT INTO supporter (email, full_name, phone, location_id)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (email) DO NOTHING RETURNING supporter_id
      `, [inquiry.email, inquiry.name, inquiry.phone, location.location_id]);
      [person] = match.rows;
      if (!person) ({ rows: [person] } = await db.query('SELECT supporter_id FROM supporter WHERE email = $1', [inquiry.email]));
    }
    let organization = null;
    if (inquiry.organization) {
      const { rows: [matched] } = await db.query(`
        INSERT INTO organization (organization_name, org_category) VALUES ($1, $2)
        ON CONFLICT (organization_name) DO UPDATE SET organization_name = EXCLUDED.organization_name
        RETURNING organization_id
      `, [inquiry.organization, inquiry.organizationKind]);
      organization = matched.organization_id;
    }
    const { rows: [{ inquiry_id: id }] } = await db.query(`
      INSERT INTO inquiry (supporter_id, organization_id, role_title, inquiry_type, message, contact_consent,
        ai_use_consent, ai_use_consent_granted_at,
        source_page, retry_key, request_fingerprint, newsletter_requested, submitted_at)
      VALUES ($1, $2, $3, $4, $5, true, $6, CASE WHEN $6 THEN clock_timestamp() ELSE NULL END, $7, $8, $9, $10, clock_timestamp()) RETURNING inquiry_id
    `, [person.supporter_id, organization, inquiry.role, inquiry.type, inquiry.message, Boolean(inquiry.aiUseConsent), inquiry.source,
      retryKey, fingerprint, inquiry.newsletter]);
    const selectedPillars = await db.query(`
      INSERT INTO inquiry_pillar SELECT $1, pillar_id FROM pillar WHERE pillar_name = ANY($2::text[])
    `, [id, inquiry.pillars]);
    const selectedSupport = await db.query(`
      INSERT INTO inquiry_support_type SELECT $1, support_type_id FROM support_type WHERE support_type_name = ANY($2::text[])
    `, [id, inquiry.support]);
    if (selectedPillars.rowCount !== inquiry.pillars.length || selectedSupport.rowCount !== inquiry.support.length) {
      throw new Error('Inquiry lookup data is incomplete');
    }
    if (inquiry.givingRange) await db.query('INSERT INTO inquiry_donor_detail VALUES ($1, $2)', [id, inquiry.givingRange]);
    if (inquiry.program) await db.query('INSERT INTO inquiry_university_detail VALUES ($1, $2, $3)', [id, organization, inquiry.program]);
    if (notificationsEnabled) {
      const outbox = createInquiryNotificationOutbox(db);
      await outbox.enqueueAcknowledgment({ inquiryId: String(id), submitterEmail: inquiry.email });
      const { rows: [owner] } = await db.query(`
        SELECT staff.staff_user_id AS id, staff.staff_email AS email
        FROM supporter s JOIN staff_user staff ON staff.staff_user_id = s.owner_staff_id
        WHERE s.supporter_id = $1 AND staff.auth_subject IS NOT NULL AND staff.access_role IS NOT NULL
      `, [person.supporter_id]);
      if (owner) await outbox.enqueueStaffAlert({ inquiryId: String(id),
        assignedStaffId: String(owner.id), assignedStaffEmail: owner.email });
    }
    await db.query('COMMIT');
    return { id, replay: false };
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally {
    db.release();
  }
}
