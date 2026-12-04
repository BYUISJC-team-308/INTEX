export const COOKIE_NOTICE_KEY = 'src.cookie-notice.v1';

export function hasAcknowledgedCookieNotice(storage) {
  try {
    return storage.getItem(COOKIE_NOTICE_KEY) === 'acknowledged';
  } catch {
    return false;
  }
}

export function acknowledgeCookieNotice(storage) {
  try {
    storage.setItem(COOKIE_NOTICE_KEY, 'acknowledged');
  } catch {
    // The notice can still close for this visit when browser storage is unavailable.
  }
}
