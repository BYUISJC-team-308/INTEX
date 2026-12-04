import { useEffect, useState } from 'react';
import { AdminApp } from './AdminApp.jsx';
import {
  REVIEWER_ACCESS_EXPIRES_AT,
  REVIEWER_SESSION_KEY,
  reviewerAccessAvailable,
  validReviewerCredentials,
} from './reviewerAccess.js';

function hasReviewerSession() {
  try {
    return window.sessionStorage.getItem(REVIEWER_SESSION_KEY) === REVIEWER_ACCESS_EXPIRES_AT;
  } catch {
    return false;
  }
}

export default function ReviewerSignIn() {
  const [signedIn, setSignedIn] = useState(() => reviewerAccessAvailable() && hasReviewerSession());
  const [message, setMessage] = useState('');

  useEffect(() => {
    document.title = 'Reviewer sign in | Solomon Rise & Care';
  }, []);

  if (!reviewerAccessAvailable()) {
    return <section className="admin-home admin-panel" aria-labelledby="review-expired-title">
      <h1 id="review-expired-title">Reviewer access has expired</h1>
      <p>This temporary presentation login closed automatically after the review window.</p>
      <a href="/">Return to the public website</a>
    </section>;
  }

  if (!signedIn) {
    return <section className="admin-home admin-panel" aria-labelledby="review-sign-in-title">
      <p className="admin-kicker">Temporary reviewer access</p>
      <h1 id="review-sign-in-title">Sign in to the reviewer workspace</h1>
      <p>Use the presentation credentials supplied by the project team.</p>
      <form className="admin-form" onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        if (!validReviewerCredentials(data.get('username'), data.get('password'))) {
          setMessage('The username or password is incorrect.');
          return;
        }
        try { window.sessionStorage.setItem(REVIEWER_SESSION_KEY, REVIEWER_ACCESS_EXPIRES_AT); } catch { /* session stays in memory */ }
        setMessage('');
        setSignedIn(true);
      }}>
        <label>Username<input name="username" autoComplete="username" required /></label>
        <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
        <button className="admin-primary" type="submit">Sign in</button>
      </form>
      {message && <p role="alert">{message}</p>}
      <p><small>This account uses fictional presentation data. Website edits stay only in this browser.</small></p>
    </section>;
  }

  const previewControls = <section className="admin-preview-notice" aria-labelledby="reviewer-title">
    <h2 id="reviewer-title">Reviewer workspace</h2>
    <p>Fictional review data. Website edits stay in this browser; no production records are loaded.</p>
    <button type="button" onClick={() => {
      try { window.sessionStorage.removeItem(REVIEWER_SESSION_KEY); } catch { /* memory state still closes */ }
      setSignedIn(false);
    }}>Sign out</button>
  </section>;

  return <AdminApp role="admin" actor="temporary-reviewer" preview previewControls={previewControls}
    refreshAccount={async () => ({ role: 'admin' })} />;
}
