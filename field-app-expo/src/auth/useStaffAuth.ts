import * as AuthSession from 'expo-auth-session';
import Constants from 'expo-constants';
import * as Network from 'expo-network';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  authRedirectUri,
  authScopes,
  checkEmailMfa,
  describeEmailMfa,
  refreshStaffAccessToken,
  cognitoClientId,
  cognitoDiscovery,
  cognitoIssuer,
  clearStoredTokens,
  getStaffAccessToken,
  getStoredStaffSubject,
  isAuthConfigured,
  revokeAndClearTokens,
  saveTokenResponse,
} from './cognito';

export function useStaffAuth() {
  const issuerDiscovery = AuthSession.useAutoDiscovery(cognitoIssuer);
  const discovery = issuerDiscovery || cognitoDiscovery;
  const redirectUri = useMemo(() => authRedirectUri, []);
  const [request, response, promptAsync] = AuthSession.useAuthRequest(
    {
      clientId: cognitoClientId,
      redirectUri,
      responseType: AuthSession.ResponseType.Code,
      scopes: authScopes,
      usePKCE: true,
      prompt: AuthSession.Prompt.Login,
    },
    discovery,
  );
  const [staffSubject, setStaffSubject] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [emailMfaCheck, setEmailMfaCheck] = useState<string | null>(null);
  const responseError = response?.type === 'success'
    && (!response.params.code || !request?.codeVerifier)
    ? 'Sign-in did not finish. Please try again.'
    : null;
  const visibleError = error || responseError;
  const canUseRegisteredRedirect = Constants.appOwnership !== 'expo'
    || Boolean(process.env.EXPO_PUBLIC_COGNITO_REDIRECT_URI);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!isAuthConfigured) {
        if (active) setIsLoading(false);
        return;
      }
      const network = await Network.getNetworkStateAsync().catch(() => null);
      if (network?.isConnected && network.isInternetReachable !== false) await getStaffAccessToken(discovery);
      const subject = await getStoredStaffSubject();
      if (active) {
        setStaffSubject(subject);
        setIsLoading(false);
      }
    })().catch(() => {
      if (active) {
        setStaffSubject(null);
        setIsLoading(false);
      }
    });
    return () => { active = false; };
  }, [discovery]);

  useEffect(() => {
    if (response?.type !== 'success') return;
    const code = response.params.code;
    const verifier = request?.codeVerifier;
    if (!code || !verifier) return;

    let active = true;
    (async () => {
      const tokens = await AuthSession.exchangeCodeAsync({
        clientId: cognitoClientId,
        code,
        redirectUri,
        extraParams: { code_verifier: verifier },
      }, discovery);
      if (!tokens.accessToken || !tokens.refreshToken) throw new Error('The sign-in service did not return a complete session.');
      await saveTokenResponse(tokens);
      if (checkEmailMfa) {
        const fresh = describeEmailMfa(tokens.accessToken);
        const refreshed = await refreshStaffAccessToken(discovery, tokens.refreshToken)
          .then(describeEmailMfa, () => 'Token refresh failed');
        if (active) setEmailMfaCheck(`New sign-in: ${fresh}\nAfter refresh: ${refreshed}`);
      }
      const subject = await getStoredStaffSubject();
      if (!subject) throw new Error('The staff account could not be identified.');
      if (active) {
        setStaffSubject(subject);
        setError(null);
      }
    })().catch(async () => {
      await clearStoredTokens();
      if (active) {
        setStaffSubject(null);
        setError('Sign-in did not finish. Check the app callback setup and try again.');
      }
    });
    return () => { active = false; };
  }, [response, request, redirectUri, discovery]);

  const signIn = useCallback(async () => {
    setError(null);
    if (!isAuthConfigured) {
      setError('Staff sign-in is not configured yet.');
      return;
    }
    if (!canUseRegisteredRedirect) {
      setError('Staff sign-in needs the Android development build. Expo Go uses a temporary callback address.');
      return;
    }
    if (!request) {
      setError('Sign-in is still loading. Try again in a moment.');
      return;
    }
    const result = await promptAsync();
    if (result.type === 'error') setError('Could not open staff sign-in. Please try again.');
  }, [canUseRegisteredRedirect, promptAsync, request]);

  const signOut = useCallback(async () => {
    await revokeAndClearTokens(discovery);
    setStaffSubject(null);
    setError(null);
    setEmailMfaCheck(null);
  }, [discovery]);

  const getAccessToken = useCallback(async () => {
    const token = await getStaffAccessToken(discovery);
    setStaffSubject(await getStoredStaffSubject());
    return token;
  }, [discovery]);

  return { isSignedIn: Boolean(staffSubject), staffSubject, isLoading, error: visibleError, signIn, signOut, getAccessToken, isConfigured: isAuthConfigured, emailMfaCheck };
}
