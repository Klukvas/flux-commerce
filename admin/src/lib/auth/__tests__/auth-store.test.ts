import { describe, it, expect, vi, beforeEach } from 'vitest';

// Import fresh instance for each test by using dynamic import
let authStore: typeof import('../auth-store').authStore;

beforeEach(async () => {
  vi.resetModules();
  const mod = await import('../auth-store');
  authStore = mod.authStore;
});

describe('authStore', () => {
  it('starts with null token and admin', () => {
    expect(authStore.getToken()).toBeNull();
    expect(authStore.getAdmin()).toBeNull();
  });

  it('sets token', () => {
    authStore.setToken('test-token');
    expect(authStore.getToken()).toBe('test-token');
  });

  it('sets auth (token + admin)', () => {
    const admin = {
      id: '1',
      email: 'admin@test.com',
      firstName: 'Test',
      lastName: 'Admin',
      roles: [{ id: '1', name: 'ADMIN' }],
      createdAt: '2024-01-01',
    };

    authStore.setAuth('my-token', admin);
    expect(authStore.getToken()).toBe('my-token');
    expect(authStore.getAdmin()).toEqual(admin);
  });

  it('clears token and admin', () => {
    authStore.setToken('token-to-clear');
    authStore.clearToken();
    expect(authStore.getToken()).toBeNull();
    expect(authStore.getAdmin()).toBeNull();
  });

  it('returns snapshot of state', () => {
    const snapshot = authStore.getSnapshot();
    expect(snapshot).toEqual({ token: null, admin: null });
  });

  it('notifies subscribers on setToken', () => {
    const listener = vi.fn();
    authStore.subscribe(listener);
    authStore.setToken('new-token');
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('notifies subscribers on setAuth', () => {
    const listener = vi.fn();
    authStore.subscribe(listener);
    authStore.setAuth('token', {
      id: '1',
      email: 'a@b.com',
      firstName: 'A',
      lastName: 'B',
      roles: [],
      createdAt: '',
    });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('notifies subscribers on clearToken', () => {
    const listener = vi.fn();
    authStore.subscribe(listener);
    authStore.clearToken();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('unsubscribes correctly', () => {
    const listener = vi.fn();
    const unsubscribe = authStore.subscribe(listener);
    unsubscribe();
    authStore.setToken('after-unsub');
    expect(listener).not.toHaveBeenCalled();
  });

  it('preserves admin when setToken is called', () => {
    const admin = {
      id: '1',
      email: 'a@b.com',
      firstName: 'A',
      lastName: 'B',
      roles: [],
      createdAt: '',
    };
    authStore.setAuth('old-token', admin);
    authStore.setToken('new-token');
    expect(authStore.getAdmin()).toEqual(admin);
  });
});
