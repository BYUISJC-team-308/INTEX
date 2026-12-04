export const JUDGE_DEMO_EXPIRES_AT = '2026-12-06T06:59:00Z';

export function judgeDemoAvailable(now = Date.now()) {
  return now < Date.parse(JUDGE_DEMO_EXPIRES_AT);
}
