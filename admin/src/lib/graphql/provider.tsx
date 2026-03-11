'use client';

import { useMemo } from 'react';
import { UrqlProvider, ssrExchange } from '@urql/next';
import { createUrqlClient } from './client';

export function GraphQLProvider({ children }: { children: React.ReactNode }) {
  const [client, ssr] = useMemo(() => {
    const ssr = ssrExchange();
    const client = createUrqlClient(ssr);
    return [client, ssr];
  }, []);

  return (
    <UrqlProvider client={client} ssr={ssr}>
      {children}
    </UrqlProvider>
  );
}
