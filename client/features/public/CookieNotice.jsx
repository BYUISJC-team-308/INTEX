import React, { useState } from 'react';
import { acknowledgeCookieNotice, hasAcknowledgedCookieNotice } from './cookieNotice.js';

export function CookieNotice({ onNavigate }) {
  const [visible, setVisible] = useState(() => !hasAcknowledgedCookieNotice(window.localStorage));

  if (!visible) return null;

  const dismiss = () => {
    acknowledgeCookieNotice(window.localStorage);
    setVisible(false);
  };

  return (
    <aside className="src-cookie-notice" aria-labelledby="cookie-notice-title">
      <div>
        <p id="cookie-notice-title" className="src-cookie-notice__title">Essential cookies only</p>
        <p className="src-cookie-notice__copy">
          We use secure cookies when staff sign in. Public pages do not use advertising or analytics cookies.{' '}
          <a href="/privacy" onClick={(event) => onNavigate(event, '/privacy')}>Read our privacy policy</a>.
        </p>
      </div>
      <button className="src-btn src-btn--primary src-cookie-notice__button" type="button" onClick={dismiss}>
        Got it
      </button>
    </aside>
  );
}
