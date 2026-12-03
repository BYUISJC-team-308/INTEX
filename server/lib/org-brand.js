/**
 * Single source of truth for the organization's short and long names across
 * public pages, admin UI, field app, emails, and content defaults.
 *
 * NOTE (Team naming conflict): Team notes conflicted between "SR and C" and "SC&A",
 * while the client slide deck uses "SR&C". Change ORG_SHORT_NAME here (one line)
 * and re-run `node scripts/update-org-short-name.js` once the team confirms the
 * official short name with the client.
 */

export const ORG_SHORT_NAME = 'SR and C';
export const ORG_LONG_NAME = 'Solomon Rise & Care Association';

/**
 * Matches deprecated user-visible abbreviation variants as whole tokens without
 * matching internal lowercase identifiers (CSS classes, file paths, DB tables).
 */
export const FORBIDDEN_ORG_ABBREVIATION_RE =
  /(?<![A-Za-z0-9])(?:SRCA|SR&C|SR & C|SR&amp;C|SC&A|S\.R\.C\.A\.)(?![A-Za-z0-9])/g;

export function normalizeOrgShortName(text, shortName = ORG_SHORT_NAME) {
  if (typeof text !== 'string' || !text) return text;
  return text.replace(FORBIDDEN_ORG_ABBREVIATION_RE, shortName);
}

export function findForbiddenOrgAbbreviations(text) {
  if (typeof text !== 'string' || !text) return [];
  return [...text.matchAll(FORBIDDEN_ORG_ABBREVIATION_RE)].map((match) => match[0]);
}
