import { CognitoJwtVerifier } from 'aws-jwt-verify';
import { CognitoIdentityProviderClient, GetUserCommand } from '@aws-sdk/client-cognito-identity-provider';

export function createCognitoStaffProvider({ userPoolId, clientId, domain, redirectUri,
  temporaryTaSubject, fetchImpl = fetch, idVerifier, accessVerifier, getUser } = {}) {
  const region = typeof userPoolId === 'string' ? userPoolId.split('_')[0] : '';
  if (!/^[a-z]{2}-[a-z]+-\d$/u.test(region)
    || typeof clientId !== 'string' || !/^[A-Za-z0-9]+$/u.test(clientId)
    || typeof domain !== 'string' || domain !== `${domain.split('.')[0]}.auth.${region}.amazoncognito.com`
    || !/^[a-z0-9-]+$/u.test(domain.split('.')[0])
    || typeof redirectUri !== 'string' || !redirectUri.startsWith('https://')
    || typeof fetchImpl !== 'function') {
    throw new TypeError('Valid Cognito pool, public client, domain and HTTPS callback are required');
  }
  const idJwt = idVerifier ?? CognitoJwtVerifier.create({ userPoolId, clientId, tokenUse: 'id' });
  const accessJwt = accessVerifier ?? CognitoJwtVerifier.create({ userPoolId, clientId, tokenUse: 'access' });
  const identityClient = getUser ? null : new CognitoIdentityProviderClient({ region });
  const lookupUser = getUser ?? ((accessToken) => identityClient.send(new GetUserCommand({ AccessToken: accessToken })));

  return {
    logoutUrl() {
      const url = new URL(`https://${domain}/logout`);
      url.searchParams.set('client_id', clientId);
      url.searchParams.set('logout_uri', new URL('/admin', redirectUri).toString());
      return url.toString();
    },
    authorizeUrl({ state, challenge, nonce }) {
      const url = new URL(`https://${domain}/oauth2/authorize`);
      for (const [key, value] of Object.entries({ response_type: 'code', client_id: clientId,
        redirect_uri: redirectUri, scope: 'openid email aws.cognito.signin.user.admin',
        state, nonce, code_challenge: challenge, code_challenge_method: 'S256' })) {
        url.searchParams.set(key, value);
      }
      if (temporaryTaSubject) url.searchParams.set('prompt', 'login');
      return url.toString();
    },
    async exchangeAndVerify(code, verifier, nonce) {
      const response = await fetchImpl(`https://${domain}/oauth2/token`, {
        method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(8_000),
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ grant_type: 'authorization_code', client_id: clientId,
          redirect_uri: redirectUri, code, code_verifier: verifier }),
      });
      if (!response.ok) throw new Error('Cognito code exchange failed');
      const tokens = await response.json();
      if (typeof tokens.id_token !== 'string' || typeof tokens.access_token !== 'string') {
        throw new Error('Cognito returned incomplete tokens');
      }
      const [id, access] = await Promise.all([
        idJwt.verify(tokens.id_token), accessJwt.verify(tokens.access_token),
      ]);
      if (!id.sub || id.sub !== access.sub || id.nonce !== nonce) {
        throw new Error('Cognito subject or nonce mismatch');
      }
      if (temporaryTaSubject) {
        const passwordVerified = [id, access].every((token) =>
          Array.isArray(token.amr) && token.amr.includes('pwd'));
        if (id.sub !== temporaryTaSubject || !passwordVerified) {
          throw new Error('The approved TA identity and password are required');
        }
        return { subject: id.sub, sessionActive: true, temporaryTa: true };
      }
      // Managed login can issue a first-sign-in token before MFA enrollment is complete.
      // Require evidence of both factors in the verified tokens for this login.
      const completedEmailMfa = [id, access].every((token) =>
        Array.isArray(token.amr)
        && token.amr.includes('pwd')
        && token.amr.includes('email_otp')
        && token.amr.includes('mfa'));
      if (!completedEmailMfa) throw new Error('Password and email MFA are required');
      const user = await lookupUser(tokens.access_token);
      const userSub = user.UserAttributes?.find((attribute) => attribute.Name === 'sub')?.Value;
      if (userSub !== id.sub || !user.UserMFASettingList?.includes('EMAIL_OTP')) {
        throw new Error('Email MFA enrollment is required');
      }
      return { subject: id.sub, sessionActive: true, mfaComplete: true };
    },
  };
}
