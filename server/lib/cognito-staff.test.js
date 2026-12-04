import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCognitoStaffProvider } from './cognito-staff.js';

test('Cognito callback requires verified password and email MFA for this sign-in', async () => {
  let enrolled = true;
  let idMethods = ['pwd', 'email_otp', 'mfa'];
  let accessMethods = ['pwd', 'email_otp', 'mfa'];
  let exchanged;
  const provider = createCognitoStaffProvider({
    userPoolId: 'us-west-2_EXAMPLE', clientId: 'exampleclient',
    domain: 'intex-test.auth.us-west-2.amazoncognito.com',
    redirectUri: 'https://intex.3-08.is404.net/api/auth/callback',
    fetchImpl: async (_url, options) => {
      exchanged = Object.fromEntries(options.body);
      return { ok: true, json: async () => ({ id_token: 'id', access_token: 'access' }) };
    },
    idVerifier: { verify: async () => ({ sub: 'subject-1', nonce: 'nonce-1', amr: idMethods }) },
    accessVerifier: { verify: async () => ({ sub: 'subject-1', amr: accessMethods }) },
    getUser: async () => ({ UserAttributes: [{ Name: 'sub', Value: 'subject-1' }],
      UserMFASettingList: enrolled ? ['EMAIL_OTP'] : [] }),
  });
  const url = new URL(provider.authorizeUrl({ state: 'state-1', challenge: 'challenge-1', nonce: 'nonce-1' }));
  const logout = new URL(provider.logoutUrl());
  assert.equal(logout.pathname, '/logout');
  assert.equal(logout.searchParams.get('client_id'), 'exampleclient');
  assert.equal(logout.searchParams.get('logout_uri'), 'https://intex.3-08.is404.net/admin');
  assert.equal(url.protocol, 'https:');
  assert.equal(url.searchParams.get('response_type'), 'code');
  assert.equal(url.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(url.searchParams.get('state'), 'state-1');
  assert.deepEqual(await provider.exchangeAndVerify('code-1', 'verifier-1', 'nonce-1'), {
    subject: 'subject-1', sessionActive: true, mfaComplete: true,
  });
  assert.equal(exchanged.code_verifier, 'verifier-1');
  enrolled = false;
  await assert.rejects(() => provider.exchangeAndVerify('code-1', 'verifier-1', 'nonce-1'), /Email MFA/u);
  enrolled = true;
  idMethods = ['pwd'];
  await assert.rejects(() => provider.exchangeAndVerify('code-1', 'verifier-1', 'nonce-1'), /Password and email MFA/u);
  idMethods = ['pwd', 'email_otp', 'mfa'];
  accessMethods = ['email_otp'];
  await assert.rejects(() => provider.exchangeAndVerify('code-1', 'verifier-1', 'nonce-1'), /Password and email MFA/u);
});

test('Cognito provider rejects a non-Cognito domain', () => {
  assert.throws(() => createCognitoStaffProvider({ userPoolId: 'us-west-2_EXAMPLE',
    clientId: 'exampleclient', domain: 'attacker.example', redirectUri: 'https://example.org/callback' }), TypeError);
});

test('temporary TA sign-in accepts only the configured subject with a verified password', async () => {
  let subject = 'approved-ta';
  let methods = ['pwd'];
  const provider = createCognitoStaffProvider({
    userPoolId: 'us-west-2_TAEXAMPLE',
    clientId: 'temporaryclient',
    domain: 'intex-ta.auth.us-west-2.amazoncognito.com',
    redirectUri: 'https://example.org/api/auth/ta/callback',
    temporaryTaSubject: 'approved-ta',
    fetchImpl: async () => ({ ok: true, json: async () => ({ id_token: 'id', access_token: 'access' }) }),
    idVerifier: { verify: async () => ({ sub: subject, nonce: 'nonce', amr: methods }) },
    accessVerifier: { verify: async () => ({ sub: subject, amr: methods }) },
    getUser: async () => assert.fail('TA sign-in does not consult the staff pool'),
  });
  assert.equal(new URL(provider.authorizeUrl({})).searchParams.get('prompt'), 'login');
  assert.deepEqual(await provider.exchangeAndVerify('code', 'pkce', 'nonce'), {
    subject: 'approved-ta', sessionActive: true, temporaryTa: true,
  });
  await assert.rejects(provider.exchangeAndVerify('code', 'pkce', 'wrong nonce'), /nonce mismatch/u);
  subject = 'different-account';
  await assert.rejects(provider.exchangeAndVerify('code', 'pkce', 'nonce'), /approved TA identity/u);
  subject = 'approved-ta';
  methods = ['email_otp'];
  await assert.rejects(provider.exchangeAndVerify('code', 'pkce', 'nonce'), /password are required/u);
});
