export const REVIEWER_ACCESS_EXPIRES_AT = '2026-12-06T06:59:00Z';
export const REVIEWER_USERNAME = 'reviewer';
export const REVIEWER_PASSWORD = 'SRCA-Judges-2026!';
export const REVIEWER_SESSION_KEY = 'intex.reviewer-access.v1';

export function reviewerAccessAvailable(now = Date.now()) {
  return now < Date.parse(REVIEWER_ACCESS_EXPIRES_AT);
}

export function validReviewerCredentials(username, password, now = Date.now()) {
  return reviewerAccessAvailable(now)
    && username === REVIEWER_USERNAME
    && password === REVIEWER_PASSWORD;
}
