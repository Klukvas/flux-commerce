'use client';

import { createContext, useCallback, useSyncExternalStore } from 'react';
import { useMutation } from 'urql';
import { useRouter } from 'next/navigation';
import { useLocale } from 'next-intl';
import { authStore, type AdminUser } from './auth-store';
import { ADMIN_LOGIN_MUTATION, ADMIN_LOGOUT_MUTATION } from '@/operations/auth';

export interface AuthContextValue {
  admin: AdminUser | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const locale = useLocale();

  const snapshot = useSyncExternalStore(
    authStore.subscribe,
    authStore.getSnapshot,
    authStore.getServerSnapshot,
  );

  const [, executeLogin] = useMutation(ADMIN_LOGIN_MUTATION);
  const [, executeLogout] = useMutation(ADMIN_LOGOUT_MUTATION);

  const login = useCallback(
    async (email: string, password: string) => {
      const result = await executeLogin({ input: { email, password } });
      const data = result.data?.adminLogin;

      if (data?.__typename === 'AdminLoginSuccess') {
        authStore.setAuth(data.accessToken, {
          id: data.admin.id,
          email: data.admin.email,
          firstName: data.admin.firstName,
          lastName: data.admin.lastName,
          roles: data.admin.roles,
          createdAt: data.admin.createdAt,
        });
        return { success: true };
      }

      const errorMessage = data?.message ?? 'Login failed';
      return { success: false, error: errorMessage };
    },
    [executeLogin],
  );

  const logout = useCallback(async () => {
    await executeLogout({});
    authStore.clearToken();
    router.push(`/${locale}/login`);
  }, [executeLogout, router, locale]);

  const value: AuthContextValue = {
    admin: snapshot.admin,
    isAuthenticated: !!snapshot.token,
    login,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
