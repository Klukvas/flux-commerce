'use client';

import { createContext, useCallback, useSyncExternalStore } from 'react';
import { useMutation } from 'urql';
import { useRouter } from 'next/navigation';
import { useLocale } from 'next-intl';
import { authStore, type Customer } from './auth-store';
import {
  CUSTOMER_LOGIN_MUTATION,
  CUSTOMER_LOGOUT_MUTATION,
  CUSTOMER_REGISTER_MUTATION,
} from '@/operations/auth';

export interface AuthContextValue {
  customer: Customer | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  register: (input: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
  }) => Promise<{ success: boolean; error?: string }>;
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

  const [, executeLogin] = useMutation(CUSTOMER_LOGIN_MUTATION);
  const [, executeLogout] = useMutation(CUSTOMER_LOGOUT_MUTATION);
  const [, executeRegister] = useMutation(CUSTOMER_REGISTER_MUTATION);

  const login = useCallback(
    async (email: string, password: string) => {
      const result = await executeLogin({ email, password });

      if (result.error) {
        return { success: false, error: result.error.message };
      }

      const data = result.data?.loginCustomer;

      if (data?.__typename === 'CustomerLoginSuccess') {
        authStore.setAuth(data.accessToken, {
          id: data.customer.id,
          email: data.customer.email,
          firstName: data.customer.firstName,
          lastName: data.customer.lastName,
          phone: data.customer.phone,
          status: data.customer.status,
          createdAt: data.customer.createdAt,
        });
        return { success: true };
      }

      const errorMessage = data?.message ?? 'Login failed';
      return { success: false, error: errorMessage };
    },
    [executeLogin],
  );

  const register = useCallback(
    async (input: { email: string; password: string; firstName: string; lastName: string }) => {
      const result = await executeRegister(input);

      if (result.error) {
        return { success: false, error: result.error.message };
      }

      const data = result.data?.registerCustomer;

      if (data?.__typename === 'CustomerRegisterSuccess') {
        authStore.setAuth(data.accessToken, {
          id: data.customer.id,
          email: data.customer.email,
          firstName: data.customer.firstName,
          lastName: data.customer.lastName,
          phone: data.customer.phone,
          status: data.customer.status,
          createdAt: data.customer.createdAt,
        });
        return { success: true };
      }

      const errorMessage = data?.message ?? 'Registration failed';
      return { success: false, error: errorMessage };
    },
    [executeRegister],
  );

  const logout = useCallback(async () => {
    await executeLogout({});
    authStore.clearToken();
    router.push(`/${locale}`);
  }, [executeLogout, router, locale]);

  const value: AuthContextValue = {
    customer: snapshot.customer,
    isAuthenticated: !!snapshot.token,
    login,
    register,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
