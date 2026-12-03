// Validation, team-member parsing, and S7-aligned notification planning for
// University Project Board applications.

import { normalizeInquiryEmail } from './inquiry-protection.js';
import { ORG_SHORT_NAME } from './org-brand.js';

const SLUG_OR_ID = /^(?:[a-z0-9]+(?:-[a-z0-9]+)*|[1-9][0-9]*)$/;
export const MIN_APPLICATION_ELAPSED_MS = 1500;
export const APPLICATION_STATUSES = [
  'new',
  'under_review',
  'shortlisted',
  'approved',
  'declined',
  'withdrawn',
];

function cleanText(value, max) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > max || trimmed.includes('\0')) return '';
  return trimmed;
}

function optionalText(value, max) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > max || trimmed.includes('\0')) return undefined;
  return trimmed;
}

/**
 * Parse lines or semicolon-separated entries like "Jane Doe - Frontend" or "Jane Doe (Data)"
 * into normalized team_member records for university_application_member.
 */
export function parseTeamMembers(raw) {
  const text = cleanText(raw, 2000);
  if (!text) return [];
  const entries = text
    .split(/\r?\n|;/)
    .map((line) => line.replace(/^[-*•\d.)\s]+/, '').trim())
    .filter(Boolean)
    .slice(0, 20);

  return entries
    .map((entry, index) => {
      const dashMatch = entry.match(/^(.+?)\s*(?:—|–|-|:)\s*(.+)$/);
      if (dashMatch) {
        return {
          memberName: dashMatch[1].trim().slice(0, 150),
          memberRole: dashMatch[2].trim().slice(0, 120) || null,
          displayOrder: index + 1,
        };
      }
      const parenMatch = entry.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
      if (parenMatch) {
        return {
          memberName: parenMatch[1].trim().slice(0, 150),
          memberRole: parenMatch[2].trim().slice(0, 120) || null,
          displayOrder: index + 1,
        };
      }
      return {
        memberName: entry.slice(0, 150),
        memberRole: null,
        displayOrder: index + 1,
      };
    })
    .filter((item) => item.memberName.length > 0);
}

/**
 * Server-side validation for all 14 Section 4 fields + honeypot + timing guard.
 */
export function validateUniversityApplication(body, { now = Date.now() } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, fieldErrors: { form: 'Invalid application payload.' } };
  }

  // Honeypot field: silently accept spam traps without writing to the database.
  const honeypotValue =
    typeof body.website_url === 'string'
      ? body.website_url.trim()
      : typeof body.website === 'string'
        ? body.website.trim()
        : '';
  if (honeypotValue !== '') {
    return { valid: true, honeypot: true };
  }

  // Timing check: reject automated instant submissions (<1.5s after form render).
  if (body.form_started_at !== undefined && body.form_started_at !== null && body.form_started_at !== '') {
    const startedAt = Number(body.form_started_at);
    if (!Number.isFinite(startedAt) || now - startedAt < MIN_APPLICATION_ELAPSED_MS) {
      return {
        valid: false,
        tooFast: true,
        fieldErrors: { form: 'Please pause a moment and submit your application again.' },
      };
    }
  }

  const fieldErrors = {};

  const projectIdRaw = typeof body.project_id === 'number' ? String(body.project_id) : cleanText(body.project_id, 100);
  if (!projectIdRaw || !SLUG_OR_ID.test(projectIdRaw)) {
    fieldErrors.project_id = 'Choose a project to apply for.';
  }

  const teamName = cleanText(body.team_name, 150);
  if (!teamName) fieldErrors.team_name = 'Enter your team name.';

  const universityProgram = cleanText(body.university_program, 200);
  if (!universityProgram) fieldErrors.university_program = 'Enter your university and program.';

  const leadName = cleanText(body.lead_name, 150);
  if (!leadName) fieldErrors.lead_name = 'Enter the team lead name.';

  const leadEmail = normalizeInquiryEmail(body.lead_email);
  if (!leadEmail || leadEmail.length > 254) {
    fieldErrors.lead_email = 'Enter a valid email address for the team lead.';
  }

  const teamMembers = parseTeamMembers(body.team_members);
  if (teamMembers.length === 0) {
    fieldErrors.team_members = 'List the other team members and their roles.';
  }

  const advisorCourse = optionalText(body.advisor_course, 200);
  if (advisorCourse === undefined) {
    fieldErrors.advisor_course = 'Keep faculty advisor or course under 200 characters.';
  }

  const approach = cleanText(body.approach, 4000);
  if (!approach) fieldErrors.approach = 'Describe your approach briefly.';

  const experience = optionalText(body.experience, 2000);
  if (experience === undefined) {
    fieldErrors.experience = 'Keep relevant experience under 2,000 characters.';
  }

  const timeline = cleanText(body.timeline, 2000);
  if (!timeline) fieldErrors.timeline = 'Provide a proposed timeline and milestones.';

  const fundingRequest = cleanText(body.funding_request, 1500);
  if (!fundingRequest) fieldErrors.funding_request = 'Explain the funding you are requesting and what it covers.';

  const localFit = cleanText(body.local_fit, 2000);
  if (!localFit) fieldErrors.local_fit = 'Explain how your solution works on a low-cost phone with little data.';

  const consentContact = body.consent_contact === true;
  if (!consentContact) {
    fieldErrors.consent_contact = `Confirm that ${ORG_SHORT_NAME} may contact your team about this application.`;
  }

  const newsletterOptIn = Boolean(body.newsletter_opt_in);

  if (Object.keys(fieldErrors).length > 0) {
    return { valid: false, fieldErrors };
  }

  return {
    valid: true,
    honeypot: false,
    data: {
      projectId: projectIdRaw,
      teamName,
      universityProgram,
      leadName,
      leadEmail,
      teamMembers,
      advisorCourse,
      approach,
      experience,
      timeline,
      fundingRequest,
      localFit,
      consentContact,
      newsletterOptIn,
    },
  };
}

/**
 * Deterministic S7-aligned notification plan built ONLY after persistence succeeds.
 * Contains no private proposal or team details; no transport is configured here.
 */
export function planUniversityApplicationNotifications({
  applicationId,
  submitterEmail,
  assignedStaffId,
  assignedStaffEmail,
}) {
  for (const value of [applicationId, submitterEmail, assignedStaffId, assignedStaffEmail]) {
    if (typeof value !== 'string' || value.trim() === '') {
      throw new TypeError('Persisted application and recipient identifiers required');
    }
  }
  const key = applicationId.trim();
  const staffKey = assignedStaffId.trim();
  return [
    {
      key: `university-application:${key}:acknowledgment`,
      kind: 'acknowledgment',
      to: submitterEmail.trim(),
      subject: 'We received your university project application',
      text: 'Thank you for applying to the Solomon Rise & Care Association University Project Board. Reviewers will look over your application and follow up by email.',
    },
    {
      key: `university-application:${key}:staff:${staffKey}`,
      kind: 'assigned_staff_alert',
      to: assignedStaffEmail.trim(),
      subject: 'New university project application received',
      text: 'A new university team application was saved. Sign in to the staff workspace to review and score it.',
    },
  ];
}
