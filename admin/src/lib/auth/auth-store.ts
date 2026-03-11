export interface AdminUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  roles: Array<{ id: string; name: string }>;
  createdAt: string;
}

interface AuthState {
  token: string | null;
  admin: AdminUser | null;
}

const SERVER_SNAPSHOT: AuthState = Object.freeze({ token: null, admin: null });

function createAuthStore() {
  let state: AuthState = { token: null, admin: null };
  const listeners = new Set<() => void>();

  function notify() {
    listeners.forEach((fn) => fn());
  }

  return {
    getToken(): string | null {
      return state.token;
    },

    getAdmin(): AdminUser | null {
      return state.admin;
    },

    setToken(token: string) {
      state = { ...state, token };
      notify();
    },

    setAuth(token: string, admin: AdminUser) {
      state = { token, admin };
      notify();
    },

    clearToken() {
      state = { token: null, admin: null };
      notify();
    },

    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    getSnapshot(): AuthState {
      return state;
    },

    getServerSnapshot(): AuthState {
      return SERVER_SNAPSHOT;
    },
  };
}

export const authStore = createAuthStore();
