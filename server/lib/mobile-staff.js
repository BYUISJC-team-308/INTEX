import { CognitoJwtVerifier } from 'aws-jwt-verify';
import { CognitoIdentityProviderClient, GetUserCommand } from '@aws-sdk/client-cognito-identity-provider';

export function createMobileStaffVerifier({ userPoolId, clientId, accessVerifier, getUser }) {
  const region = userPoolId?.split('_')[0];
  if (!/^[a-z]{2}-[a-z]+-\d+$/u.test(region ?? '') || !/^[A-Za-z0-9]+$/u.test(clientId ?? '')) {
    throw new TypeError('Mobile sync requires a Cognito pool and mobile app client');
  }
  const verifier = accessVerifier ?? CognitoJwtVerifier.create({ userPoolId, clientId, tokenUse: 'access' });
  const cognito = getUser ? null : new CognitoIdentityProviderClient({ region });
  const lookupUser = getUser ?? (accessToken => cognito.send(new GetUserCommand({ AccessToken: accessToken }),
    { abortSignal: AbortSignal.timeout(5000) }));

  return async req => {
    const token = /^Bearer ([^\s]+)$/iu.exec(req.get('authorization') ?? '')?.[1];
    if (!token) return null;
    let claims;
    try {
      claims = await verifier.verify(token);
    } catch {
      return null;
    }
    if (!claims.sub || !claims.scope?.split(' ').includes('aws.cognito.signin.user.admin')) return null;
    // Match the staff login policy: enrollment alone doesn't prove this session used MFA.
    if (!Array.isArray(claims.amr)
      || !claims.amr.includes('pwd')
      || !claims.amr.includes('email_otp')
      || !claims.amr.includes('mfa')) return null;
    const groups = claims['cognito:groups'];
    if (!Array.isArray(groups) || !groups.some(group => group === 'field-staff' || group === 'field-admins')) {
      return null;
    }

    // GetUser checks the current enrollment against the same subject in the verified access token.
    let user;
    try {
      user = await lookupUser(token);
    } catch (error) {
      if (['NotAuthorizedException', 'UserNotFoundException'].includes(error.name)) return null;
      throw error;
    }
    const subject = user.UserAttributes?.find(attribute => attribute.Name === 'sub')?.Value;
    if (subject !== claims.sub || !user.UserMFASettingList?.includes('EMAIL_OTP')) return null;
    return { subject, sessionActive: true, mfaComplete: true };
  };
}
