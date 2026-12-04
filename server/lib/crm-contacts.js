export const statuses = ['New', 'Contacted', 'In conversation', 'Partner', 'Donor', 'Closed', 'Partner/Donor'];
export const inquiryTypes = ['donor', 'funder', 'university', 'business', 'volunteer/mentor', 'other'];
export const contactCategories = ['individuals', 'investors', 'organizations'];
export const responseChannels = ['email', 'phone', 'other'];

export async function listInquiryFollowUps(pool, view, actor, limit, offset, types = []) {
  const { rows } = await pool.query(`
    SELECT i.inquiry_id AS id, s.supporter_id AS "contactId", s.full_name AS name,
      i.inquiry_type AS type, i.submitted_at AS "submittedAt", due.at AS "dueAt",
      statement_timestamp() >= due.at AS overdue, owner.staff_name AS owner
    FROM inquiry i
    JOIN supporter s USING (supporter_id)
    LEFT JOIN staff_user owner ON owner.staff_user_id = s.owner_staff_id
    CROSS JOIN LATERAL (SELECT inquiry_due_at(i.submitted_at) AS at) due
    WHERE i.first_staff_response_at IS NULL
      AND (cardinality($5::text[]) = 0 OR i.inquiry_type = ANY($5::text[]))
      AND CASE $1::text
        WHEN 'mine' THEN owner.auth_subject = $2
        WHEN 'unassigned' THEN owner.auth_subject IS NULL
        WHEN 'overdue' THEN statement_timestamp() >= due.at
        ELSE true
      END
    ORDER BY i.submitted_at, i.inquiry_id LIMIT $3 OFFSET $4
  `, [view, actor, limit, offset, types]);
  return rows;
}

export const identifier = (value) => {
  if (typeof value !== 'number' && (typeof value !== 'string' || !/^[1-9][0-9]*$/.test(value))) return null;
  const id = Number(value);
  return Number.isInteger(id) && id > 0 && id <= 2147483647 ? id : null;
};

export function crmFilters(query) {
  const { status = '', type = '', pillar = '', owner = '', search = '', category = '' } = query;
  if ((status && !statuses.includes(status)) || (type && !inquiryTypes.includes(type))
    || (pillar && !identifier(pillar)) || (owner && owner !== 'unassigned' && !identifier(owner))
    || (category !== '' && !contactCategories.includes(category))
    || typeof search !== 'string' || search.length > 254 || search.includes('\0')) return null;
  return [status || null, type || null, identifier(pillar), identifier(owner), owner === 'unassigned', search.trim() || null, category || null];
}

export async function listContacts(pool, filters, limit, offset = 0, contactId = null, archived = false) {
  const [status, type, pillar, owner, unassigned, search, category] = filters;
  const { rows } = await pool.query(`
    SELECT s.supporter_id AS id, s.full_name AS name, s.email, s.phone, s.crm_status AS status,
           s.owner_staff_id AS "ownerId", owner.staff_name AS owner, s.crm_revision AS revision, s.archived_at AS "archivedAt",
           segment.category, i.submitted_at AS "latestInquiryAt", i.message AS "latestMessage",
           coalesce(i.inquiry_count, 0) AS "inquiryCount",
           coalesce(i.unanswered_count, 0) AS "unansweredCount",
           coalesce(i.overdue_count, 0) AS "overdueCount"
    FROM supporter s
    LEFT JOIN staff_user owner ON owner.staff_user_id = s.owner_staff_id
    LEFT JOIN LATERAL (
      SELECT submitted_at, message, inquiry_type, count(*) OVER ()::integer AS inquiry_count,
             count(*) FILTER (WHERE first_staff_response_at IS NULL) OVER ()::integer AS unanswered_count,
             count(*) FILTER (WHERE first_staff_response_at IS NULL AND
               statement_timestamp() >= inquiry_due_at(submitted_at)) OVER ()::integer AS overdue_count
      FROM inquiry WHERE supporter_id = s.supporter_id
      ORDER BY submitted_at DESC, inquiry_id DESC LIMIT 1
    ) i ON true
    CROSS JOIN LATERAL (
      SELECT CASE i.inquiry_type
        WHEN 'funder' THEN 'investors'
        WHEN 'business' THEN 'organizations'
        WHEN 'university' THEN 'organizations'
        ELSE 'individuals'
      END AS category
    ) segment
    WHERE ($1::text IS NULL OR s.crm_status = $1)
      AND ($11::text IS NULL OR segment.category = $11)
      AND (($9::int IS NULL AND (s.archived_at IS NOT NULL) = $10::bool) OR s.supporter_id = $9)
      AND ($4::int IS NULL OR s.owner_staff_id = $4)
      AND (NOT $5::bool OR s.owner_staff_id IS NULL)
      AND ($6::text IS NULL OR strpos(lower(s.full_name), lower($6)) > 0 OR strpos(lower(s.email), lower($6)) > 0)
      AND (($2::text IS NULL AND $3::int IS NULL) OR EXISTS (
        SELECT 1 FROM inquiry match WHERE match.supporter_id = s.supporter_id
          AND ($2::text IS NULL OR match.inquiry_type = $2)
          AND ($3::int IS NULL OR EXISTS (SELECT 1 FROM inquiry_pillar p
            WHERE p.inquiry_id = match.inquiry_id AND p.pillar_id = $3))
      ))
    ORDER BY i.submitted_at DESC NULLS LAST, s.supporter_id DESC LIMIT $7 OFFSET $8
  `, [status, type, pillar, owner, unassigned, search, limit, offset, contactId, archived, category]);
  return rows;
}

export async function availableRelationshipStatuses(db) {
  const { rows: [constraint] } = await db.query(`
    SELECT pg_get_constraintdef(oid) AS definition FROM pg_constraint
    WHERE conrelid = 'supporter'::regclass AND conname = 'chk_supporter_crm_status'
  `);
  return constraint?.definition.includes("'Partner'") ? statuses
    : statuses.filter((status) => status !== 'Partner' && status !== 'Donor');
}

export async function secondaryEmailAvailable(db) {
  const { rows: [row] } = await db.query(
    "SELECT EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid = 'supporter'::regclass AND attname = 'secondary_email' AND NOT attisdropped) AS available",
  );
  return row.available;
}

export async function contactDetails(pool, id, actor = null) {
  const { rows } = await pool.query(`
    SELECT jsonb_build_object('name', s.full_name, 'email', s.email, 'phone', s.phone,
      'country', location.country, 'region', location.state_province,
      'revision', s.crm_revision, 'secondaryEmail', to_jsonb(s)->>'secondary_email') AS profile,
      (SELECT coalesce(jsonb_agg(q ORDER BY q."submittedAt" DESC, q.id DESC), '[]') FROM (
        SELECT i.inquiry_id AS id, i.inquiry_type AS type, i.message, i.submitted_at AS "submittedAt",
          i.first_staff_response_at AS "respondedAt", i.first_staff_response_channel AS "responseChannel",
          responder.staff_name AS "respondedBy", inquiry_due_at(i.submitted_at) AS "dueAt",
          (i.first_staff_response_at IS NULL AND statement_timestamp() >= inquiry_due_at(i.submitted_at)) AS overdue,
          o.organization_name AS organization, i.role_title AS "roleTitle",
          i.source_page AS "sourcePage", i.contact_consent AS "contactConsent",
          i.newsletter_requested AS "newsletterRequested", (i.ai_use_consent AND i.ai_use_consent_granted_at IS NOT NULL
            AND i.ai_use_consent_withdrawn_at IS NULL) AS "aiUseConsent",
          d.giving_range AS "givingRange",
          u.program_name AS "universityProgram",
          ARRAY(SELECT p.pillar_name FROM inquiry_pillar ip JOIN pillar p USING (pillar_id)
            WHERE ip.inquiry_id = i.inquiry_id ORDER BY p.pillar_name) AS pillars,
          ARRAY(SELECT t.support_type_name FROM inquiry_support_type ist JOIN support_type t USING (support_type_id)
            WHERE ist.inquiry_id = i.inquiry_id ORDER BY t.support_type_name) AS "supportTypes"
        FROM inquiry i
        LEFT JOIN staff_user responder ON responder.staff_user_id = i.first_staff_response_by
        LEFT JOIN organization o USING (organization_id)
        LEFT JOIN inquiry_donor_detail d USING (inquiry_id)
        LEFT JOIN inquiry_university_detail u USING (inquiry_id)
        WHERE i.supporter_id = $1
      ) q) AS inquiries,
      (SELECT coalesce(jsonb_agg(n ORDER BY n."createdAt" DESC, n.id DESC), '[]') FROM (
        SELECT note_id AS id, note_text AS text, created_at AS "createdAt", staff_name AS author, revision,
          coalesce(auth_subject = $2, false) AS "authoredByYou"
        FROM supporter_note LEFT JOIN staff_user ON staff_user_id = author_staff_id WHERE supporter_id = $1
      ) n) AS notes,
      (SELECT coalesce(jsonb_agg(c ORDER BY c.id), '[]') FROM (
        SELECT contact_id AS id, contact_name AS name, contact_email AS email, contact_phone AS phone,
          contact_role AS role, revision FROM supporter_contact WHERE supporter_id = $1
      ) c) AS contacts
    FROM supporter s JOIN country_state location USING (location_id) WHERE s.supporter_id = $1
  `, [id, actor]);
  return rows[0];
}

// Spreadsheet apps may interpret formula-like cells even when the CSV is quoted.
const csvCell = (value) => {
  const text = String(value ?? '');
  const safe = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/u.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
};

export function contactCsv(rows) {
  const table = [
    ['Name', 'Email', 'Status', 'Owner', 'Inquiries', 'Overdue inquiries'],
    ...rows.map((row) => [row.name, row.email, row.status, row.owner, row.inquiryCount, row.overdueCount]),
  ];
  return table.map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
