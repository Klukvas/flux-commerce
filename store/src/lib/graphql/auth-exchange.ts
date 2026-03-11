import { authExchange as createAuthExchange } from '@urql/exchange-auth';
import { authStore } from '../auth/auth-store';
import { makeOperation } from 'urql';
import { GRAPHQL_URL } from './client';

const REFRESH_MUTATION = `
  mutation RefreshToken {
    refreshToken {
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

function decodeBase64Url(str: string): string {
  // Convert URL-safe base64 to standard base64
  const base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  // Pad if necessary
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  return atob(padded);
}

function getTokenExpirationMs(token: string): number | null {
  try {
    const payload = JSON.parse(decodeBase64Url(token.split('.')[1]));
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
      body: JSON.stringify({ query: REFRESH_MUTATION }),
    });

    const json = await response.json();
    const result = json.data?.refreshToken;

    if (result?.__typename === 'RefreshTokenSuccess') {
      return result.accessToken;
    }

    return null;
  } catch {
    return null;
  }
}

export const authExchange = createAuthExchange(async () => {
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
      // Skip auth check for public/auth-related operations
      const PUBLIC_OPERATIONS = new Set([
        'LoginCustomer',
        'RefreshToken',
        'LogoutCustomer',
        'RegisterCustomer',
        'RequestPasswordReset',
        'ResetPassword',
      ]);

      const opDef = operation.query.definitions.find((d) => d.kind === 'OperationDefinition');
      const operationName =
        opDef && 'name' in opDef ? (opDef.name as { value: string } | undefined)?.value : undefined;

      if (operationName && PUBLIC_OPERATIONS.has(operationName)) {
        return false;
      }

      const token = authStore.getToken();
      if (!token) return false; // public pages don't require auth
      return isTokenExpiringSoon(token);
    },

    async refreshAuth() {
      const newToken = await refreshToken();
      if (newToken) {
        authStore.setToken(newToken);
      } else {
        authStore.clearToken();
      }
    },
  };
});
