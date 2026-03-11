import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useContext } from 'react';

// Mock urql with all exports needed
vi.mock('urql', async (importOriginal) => {
  const actual = await importOriginal<typeof import('urql')>();
  return {
    ...actual,
    useMutation: () => {
      return [{ fetching: false }, vi.fn().mockResolvedValue({ data: null })];
    },
  };
});

// Import after mocks are set up
import { AuthContext, AuthProvider } from '../auth-provider';

function useAuthContext() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('No AuthContext');
  return context;
}

describe('AuthProvider', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('provides auth context', () => {
    const { result } = renderHook(() => useAuthContext(), {
      wrapper: AuthProvider,
    });

    expect(result.current).toBeDefined();
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.admin).toBeNull();
  });

  it('starts unauthenticated', () => {
    const { result } = renderHook(() => useAuthContext(), {
      wrapper: AuthProvider,
    });

    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.admin).toBeNull();
  });

  it('exposes login function', () => {
    const { result } = renderHook(() => useAuthContext(), {
      wrapper: AuthProvider,
    });

    expect(typeof result.current.login).toBe('function');
  });

  it('exposes logout function', () => {
    const { result } = renderHook(() => useAuthContext(), {
      wrapper: AuthProvider,
    });

    expect(typeof result.current.logout).toBe('function');
  });

  it('login returns error on failed mutation', async () => {
    const { result } = renderHook(() => useAuthContext(), {
      wrapper: AuthProvider,
    });

    let loginResult: { success: boolean; error?: string };
    await act(async () => {
      loginResult = await result.current.login('test@test.com', 'wrong');
    });

    expect(loginResult!.success).toBe(false);
  });
});
