import * as AuthSession from 'expo-auth-session';
import * as SecureStore from 'expo-secure-store';

export const cognitoRegion = process.env.EXPO_PUBLIC_COGNITO_REGION || 'us-west-2';
export const cognitoUserPoolId = process.env.EXPO_PUBLIC_COGNITO_USER_POOL_ID || '';
export const cognitoClientId = process.env.EXPO_PUBLIC_COGNITO_APP_CLIENT_ID || '';
export const cognitoDomain = process.env.EXPO_PUBLIC_COGNITO_DOMAIN || '';
const configuredApiUrl = (process.env.EXPO_PUBLIC_API_URL || '').replace(/\/$/, '');
// Do not send bearer tokens or field reports over an unencrypted connection.
export const apiUrl = /^https:\/\//i.test(configuredApiUrl) ? configuredApiUrl : '';

const refreshTokenKey = 'srca.auth.refresh';
const accessTokenKey = 'srca.auth.access';
const accessExpiryKey = 'srca.auth.access-expiry';
const cognitoUserScope = 'aws.cognito.signin.user.admin';
export const authScopes = ['openid', 'email', cognitoUserScope];
export const checkEmailMfa = process.env.EXPO_PUBLIC_CHECK_EMAIL_MFA === 'true';

export function describeEmailMfa(accessToken: string) {
  try {
    const encoded = accessToken.split('.')[1];
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    let value = 0;
    let bits = 0;
    let decoded = '';
    for (const character of encoded) {
      value = (value << 6) | alphabet.indexOf(character);
      bits += 6;
      if (bits >= 8) {
        bits -= 8;
        decoded += String.fromCharCode((value >> bits) & 255);
      }
    }
    const payload: { amr?: unknown; scope?: unknown } = JSON.parse(decoded);
    const methods = Array.isArray(payload.amr) ? payload.amr : [];
    const hasUserScope = typeof payload.scope === 'string' && payload.scope.split(' ').includes(cognitoUserScope);
    return `pwd ${methods.includes('pwd') ? 'yes' : 'no'}, email_otp ${methods.includes('email_otp') ? 'yes' : 'no'}, mfa ${methods.includes('mfa') ? 'yes' : 'no'}, Cognito admin scope ${hasUserScope ? 'yes' : 'no'}`;
  } catch {
    return 'Could not read the sign-in claims';
  }
}

export const isAuthConfigured = Boolean(cognitoUserPoolId && cognitoClientId && cognitoDomain);
export const cognitoIssuer = `https://cognito-idp.${cognitoRegion}.amazonaws.com/${cognitoUserPoolId || `${cognitoRegion}_not_configured`}`;

export const cognitoDiscovery = {
  authorizationEndpoint: `https://${cognitoDomain || 'not-configured.auth.us-west-2.amazoncognito.com'}/oauth2/authorize`,
  tokenEndpoint: `https://${cognitoDomain || 'not-configured.auth.us-west-2.amazoncognito.com'}/oauth2/token`,
  revocationEndpoint: `https://${cognitoDomain || 'not-configured.auth.us-west-2.amazoncognito.com'}/oauth2/revoke`,
};

export const authRedirectUri = process.env.EXPO_PUBLIC_COGNITO_REDIRECT_URI
  || AuthSession.makeRedirectUri({ scheme: 'fieldappexpo', path: 'auth' });

export async function saveTokenResponse(tokens: AuthSession.TokenResponse, priorRefreshToken?: string | null) {
  if (!(await SecureStore.isAvailableAsync())) throw new Error('Secure token storage is unavailable on this device.');
  const expiresIn = tokens.expiresIn ?? 3600;
  const expiry = (tokens.issuedAt ?? Math.floor(Date.now() / 1000)) + expiresIn;
  await SecureStore.setItemAsync(accessTokenKey, tokens.accessToken);
  await SecureStore.setItemAsync(accessExpiryKey, String(expiry));
  const refreshToken = tokens.refreshToken || priorRefreshToken;
  if (refreshToken) await SecureStore.setItemAsync(refreshTokenKey, refreshToken);
}

export async function getStaffAccessToken(discovery: AuthSession.DiscoveryDocument) {
  if (!isAuthConfigured || !(await SecureStore.isAvailableAsync())) return null;
  const accessToken = await SecureStore.getItemAsync(accessTokenKey);
  const expiryText = await SecureStore.getItemAsync(accessExpiryKey);
  const expiry = Number(expiryText || 0);
  if (accessToken && expiry > Math.floor(Date.now() / 1000) + 60) return accessToken;

  const refreshToken = await SecureStore.getItemAsync(refreshTokenKey);
  if (!refreshToken) {
    await clearStoredTokens();
    return null;
  }

  try {
    return await refreshStaffAccessToken(discovery, refreshToken);
  } catch {
    await clearStoredTokens();
    return null;
  }
}

export async function refreshStaffAccessToken(discovery: AuthSession.DiscoveryDocument, refreshToken: string) {
  const refreshed = await AuthSession.refreshAsync({ clientId: cognitoClientId, refreshToken, scopes: authScopes }, discovery);
  await saveTokenResponse(refreshed, refreshToken);
  return refreshed.accessToken;
}

export async function clearStoredTokens() {
  await Promise.all([
    SecureStore.deleteItemAsync(accessTokenKey),
    SecureStore.deleteItemAsync(accessExpiryKey),
    SecureStore.deleteItemAsync(refreshTokenKey),
  ]);
}

export async function revokeAndClearTokens(discovery: AuthSession.DiscoveryDocument) {
  const refreshToken = await SecureStore.getItemAsync(refreshTokenKey);
  if (refreshToken && discovery.revocationEndpoint && cognitoClientId) {
    await AuthSession.revokeAsync({ clientId: cognitoClientId, token: refreshToken }, discovery).catch(() => false);
  }
  await clearStoredTokens();
}
