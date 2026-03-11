'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale } from 'next-intl';
import { useMutation } from 'urql';
import { authStore } from './auth-store';
import { ADMIN_REFRESH_TOKEN_MUTATION } from '@/operations/auth';

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const locale = useLocale();
  const [isReady, setIsReady] = useState(false);

  const [, executeRefresh] = useMutation(ADMIN_REFRESH_TOKEN_MUTATION);

  useEffect(() => {
    async function checkAuth() {
      const token = authStore.getToken();

      if (token) {
        setIsReady(true);
        return;
      }

      // Attempt silent refresh
      const result = await executeRefresh({});
      const data = result.data?.adminRefreshToken;

      if (data?.__typename === 'RefreshTokenSuccess') {
        authStore.setToken(data.accessToken);
        setIsReady(true);
      } else {
        router.replace(`/${locale}/login`);
      }
    }

    checkAuth();
  }, [executeRefresh, router, locale]);

  if (!isReady) {
    return (
      <div className="flex h-screen w-full items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  return <>{children}</>;
}
