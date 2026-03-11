export interface Customer {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  status: string;
  createdAt: string;
}

interface AuthState {
  token: string | null;
  customer: Customer | null;
}

const AUTH_STORAGE_KEY = 'eflux_auth';
const SERVER_SNAPSHOT: AuthState = Object.freeze({ token: null, customer: null });

function loadFromStorage(): AuthState {
  if (typeof window === 'undefined') return { token: null, customer: null };
  try {
    const raw = sessionStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return { token: null, customer: null };
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.token === 'string' && parsed.customer) {
      return { token: parsed.token, customer: parsed.customer };
    }
    return { token: null, customer: null };
  } catch {
    return { token: null, customer: null };
  }
}

function saveToStorage(state: AuthState): void {
  if (typeof window === 'undefined') return;
  if (state.token) {
    sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(state));
  } else {
    sessionStorage.removeItem(AUTH_STORAGE_KEY);
  }
}

function createAuthStore() {
  let state: AuthState = loadFromStorage();
  const listeners = new Set<() => void>();

  function notify() {
    listeners.forEach((fn) => fn());
  }

  return {
    getToken(): string | null {
      return state.token;
    },

    getCustomer(): Customer | null {
      return state.customer;
    },

    setToken(token: string) {
      state = { ...state, token };
      saveToStorage(state);
      notify();
    },

    setAuth(token: string, customer: Customer) {
      state = { token, customer };
      saveToStorage(state);
      notify();
    },

    clearToken() {
      state = { token: null, customer: null };
      saveToStorage(state);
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
