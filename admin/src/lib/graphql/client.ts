import { Client, fetchExchange, SSRExchange } from 'urql';
import { retryExchange } from '@urql/exchange-retry';
import { authExchange } from './auth-exchange';

export const GRAPHQL_URL = process.env.NEXT_PUBLIC_GRAPHQL_URL ?? 'http://localhost:3000/graphql';

export function createUrqlClient(ssr?: SSRExchange): Client {
  return new Client({
    url: GRAPHQL_URL,
    exchanges: [
      retryExchange({
        maxNumberAttempts: 2,
        retryIf: (error) => !!error.networkError,
      }),
      ...(ssr ? [ssr] : []),
      authExchange,
      fetchExchange,
    ],
    fetchOptions: {
      credentials: 'include',
      headers: {
        'content-type': 'application/json',
      },
    },
  });
}
