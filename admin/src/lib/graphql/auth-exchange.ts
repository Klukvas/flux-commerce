import { authExchange as createAuthExchange } from '@urql/exchange-auth';
import { authStore } from '../auth/auth-store';
import { makeOperation } from 'urql';

import { GRAPHQL_URL } from './client';

const REFRESH_MUTATION = `
  mutation AdminRefreshToken {
    adminRefreshToken {
      __typename
      ... on RefreshTokenSuccess {
        accessToken
      }
      ... on AuthenticationError {
        message
        code
      }
    }
  }
`;

function getTokenExpirationMs(token: string): number | null {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return payload.exp ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

function isTokenExpiringSoon(token: string, thresholdMs = 2 * 60 * 1000): boolean {
  const exp = getTokenExpirationMs(token);
  if (!exp) return true;
  return Date.now() >= exp - thresholdMs;
}

async function refreshToken(): Promise<string | null> {
  try {
    const response = await fetch(GRAPHQL_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        query: REFRESH_MUTATION,
      }),
    });

    const json = await response.json();
    const result = json.data?.adminRefreshToken;

    if (result?.__typename === 'RefreshTokenSuccess') {
      return result.accessToken;
    }

    return null;
  } catch {
    return null;
  }
}

export const authExchange = createAuthExchange(async (utils) => {
  return {
    addAuthToOperation(operation) {
      const token = authStore.getToken();
      if (!token) return operation;

      return makeOperation(operation.kind, operation, {
        ...operation.context,
        fetchOptions: {
          ...(typeof operation.context.fetchOptions === 'function'
            ? operation.context.fetchOptions()
            : operation.context.fetchOptions),
          headers: {
            ...(typeof operation.context.fetchOptions === 'function'
              ? (operation.context.fetchOptions() as RequestInit).headers
              : (operation.context.fetchOptions as RequestInit | undefined)?.headers),
            Authorization: `Bearer ${token}`,
          },
        },
      });
    },

    didAuthError(error) {
      return error.graphQLErrors.some((e) => e.extensions?.code === 'UNAUTHENTICATED');
    },

    willAuthError(operation) {
      // Skip auth check for login/refresh/logout mutations
      const query = operation.query.loc?.source?.body ?? '';
      if (
        query.includes('adminLogin') ||
        query.includes('adminRefreshToken') ||
        query.includes('adminLogout')
      ) {
        return false;
      }

      const token = authStore.getToken();
      if (!token) return true;
      return isTokenExpiringSoon(token);
    },

    async refreshAuth() {
      const newToken = await refreshToken();
      if (newToken) {
        authStore.setToken(newToken);
      } else {
        authStore.clearToken();
        if (typeof window !== 'undefined') {
          const locale = window.location.pathname.split('/')[1] || 'en';
          window.location.href = `/${locale}/login`;
        }
      }
    },
  };
});
