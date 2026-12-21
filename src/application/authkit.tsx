import { QueryClient } from '@tanstack/react-query';
import { AuthKitProvider as BaseAuthKitProvider, useAuth } from '@workos-inc/authkit-react';
import { useEffect } from 'react';

import { assert } from 'src/utils/assert';

import { getConfig } from './config';

export type AuthKit = ReturnType<typeof useAuth>;

type RedirectParams = {
  state: { next?: string } | null;
};

type AuthKitProviderProps = {
  queryClient: QueryClient;
  children: (authKit: AuthKit) => React.ReactNode;
};

export function AuthKitProvider({ queryClient, children }: AuthKitProviderProps) {
  const clientId = getConfig('workOsClientId');
  const apiHostname = getConfig('workOsApiHost');
  const environment = getConfig('environment');

  assert(clientId !== undefined);

  const onRedirectCallback = async ({ state }: RedirectParams) => {
    window.location.href = getSameOriginUrl(state?.next);
  };

  return (
    <BaseAuthKitProvider
      clientId={clientId}
      apiHostname={apiHostname}
      devMode={environment !== 'production'}
      redirectUri={`${window.location.origin}/account/workos/callback`}
      onRedirectCallback={(params) => void onRedirectCallback(params)}
    >
      <AuthKitGuard queryClient={queryClient}>{children}</AuthKitGuard>
    </BaseAuthKitProvider>
  );
}

// the redirect target comes from the sign-in URL, so it must not leave the app
export function getSameOriginUrl(next: string | undefined): string {
  if (next === undefined) {
    return '/';
  }

  try {
    const url = new URL(next, window.location.origin);

    // absolute, as a same-origin path like //evil.com would be read as protocol-relative
    if (url.origin === window.location.origin) {
      return url.href;
    }
  } catch {
    //
  }

  return '/';
}

type AuthKitGuardProps = {
  queryClient: QueryClient;
  children: (authKit: AuthKit) => React.ReactNode;
};

function AuthKitGuard({ queryClient, children }: AuthKitGuardProps) {
  const authKit = useAuth();

  useEffect(() => {
    const meta = { getAccessToken: authKit.getAccessToken };
    const options = queryClient.getDefaultOptions();

    queryClient.setDefaultOptions({
      ...options,
      queries: { ...options.queries, meta },
      mutations: { ...options.mutations, meta },
    });
  });

  if (authKit.isLoading) {
    return null;
  }

  return children(authKit);
}
