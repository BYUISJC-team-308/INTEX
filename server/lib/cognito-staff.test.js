import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCognitoStaffProvider } from './cognito-staff.js';

test('Cognito callback requires verified matching tokens, nonce and TOTP enrollment', async () => {
  let enrolled = true;
  let exchanged;
  const provider = createCognitoStaffProvider({
    userPoolId: 'us-west-2_EXAMPLE', clientId: 'exampleclient',
    domain: 'intex-test.auth.us-west-2.amazoncognito.com',
    redirectUri: 'https://intex.3-08.is404.net/api/auth/callback',
    fetchImpl: async (_url, options) => {
      exchanged = Object.fromEntries(options.body);
      return { ok: true, json: async () => ({ id_token: 'id', access_token: 'access' }) };
    },
    idVerifier: { verify: async () => ({ sub: 'subject-1', nonce: 'nonce-1' }) },
    accessVerifier: { verify: async () => ({ sub: 'subject-1' }) },
    getUser: async () => ({ UserAttributes: [{ Name: 'sub', Value: 'subject-1' }],
      UserMFASettingList: enrolled ? ['SOFTWARE_TOKEN_MFA'] : [] }),
  });
  const url = new URL(provider.authorizeUrl({ state: 'state-1', challenge: 'challenge-1', nonce: 'nonce-1' }));
  assert.equal(url.protocol, 'https:');
  assert.equal(url.searchParams.get('response_type'), 'code');
  assert.equal(url.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(url.searchParams.get('state'), 'state-1');
  assert.deepEqual(await provider.exchangeAndVerify('code-1', 'verifier-1', 'nonce-1'), {
    subject: 'subject-1', sessionActive: true, mfaComplete: true,
  });
  assert.equal(exchanged.code_verifier, 'verifier-1');
  enrolled = false;
  await assert.rejects(() => provider.exchangeAndVerify('code-1', 'verifier-1', 'nonce-1'), /TOTP/u);
});

test('Cognito provider rejects a non-Cognito domain', () => {
  assert.throws(() => createCognitoStaffProvider({ userPoolId: 'us-west-2_EXAMPLE',
    clientId: 'exampleclient', domain: 'attacker.example', redirectUri: 'https://example.org/callback' }), TypeError);
});
