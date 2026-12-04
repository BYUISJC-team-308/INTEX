import assert from 'node:assert/strict';
import test from 'node:test';
import { acknowledgeCookieNotice, COOKIE_NOTICE_KEY, hasAcknowledgedCookieNotice } from './cookieNotice.js';

test('cookie notice acknowledgement is remembered without setting a browser cookie', () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };

  assert.equal(hasAcknowledgedCookieNotice(storage), false);
  acknowledgeCookieNotice(storage);
  assert.equal(values.get(COOKIE_NOTICE_KEY), 'acknowledged');
  assert.equal(hasAcknowledgedCookieNotice(storage), true);
});

test('cookie notice remains available when browser storage is blocked', () => {
  const storage = {
    getItem: () => { throw new Error('blocked'); },
    setItem: () => { throw new Error('blocked'); },
  };

  assert.equal(hasAcknowledgedCookieNotice(storage), false);
  assert.doesNotThrow(() => acknowledgeCookieNotice(storage));
});
