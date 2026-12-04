import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApp } from '../index.js';

async function listen(options = {}) {
  const server = createApp(options).listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    fetch: (path, init) => fetch(`http://127.0.0.1:${server.address().port}${path}`, init),
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

test('all responses include standard security headers and HSTS behind HTTPS proxy without includeSubDomains/preload', async (t) => {
  const app = await listen();
  t.after(app.close);

  const res = await app.fetch('/api/health', {
    headers: { 'X-Forwarded-Proto': 'https' },
  });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('strict-transport-security'), 'max-age=15552000');
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('x-frame-options'), 'DENY');
  assert.equal(res.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
  assert.equal(
    res.headers.get('permissions-policy'),
    'camera=(), microphone=(), payment=(), geolocation=()'
  );
  assert.equal(res.headers.get('x-robots-tag'), null);

  const csp = res.headers.get('content-security-policy-report-only') || res.headers.get('content-security-policy');
  assert.ok(csp, 'CSP header must be present');
  assert.match(csp, /default-src 'self'/);
  assert.match(csp, /https:\/\/tile\.openstreetmap\.org/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.doesNotMatch(csp, /script-src[^;]*'unsafe-inline'/);
});

test('internal admin, reviewer, and field routes emit X-Robots-Tag noindex, and only /field permits geolocation', async (t) => {
  const app = await listen();
  t.after(app.close);

  const adminRes = await app.fetch('/admin');
  assert.equal(adminRes.headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.equal(adminRes.headers.get('x-frame-options'), 'DENY');
  assert.match(adminRes.headers.get('permissions-policy'), /geolocation=\(\)/);

  const previewRes = await app.fetch('/admin/content-preview');
  assert.equal(previewRes.headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.equal(previewRes.headers.get('x-frame-options'), 'SAMEORIGIN');

  const reviewerRes = await app.fetch('/review');
  assert.equal(reviewerRes.headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.equal(reviewerRes.headers.get('x-frame-options'), 'DENY');
  assert.match(reviewerRes.headers.get('permissions-policy'), /geolocation=\(\)/);

  const fieldRes = await app.fetch('/field');
  assert.equal(fieldRes.headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.match(fieldRes.headers.get('permissions-policy'), /geolocation=\(self\)/);
});
