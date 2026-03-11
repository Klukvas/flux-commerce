const CART_ID_KEY = 'efluxcom_cart_id';

function createCartStore() {
  let cartId: string | null = null;
  const listeners = new Set<() => void>();

  function notify() {
    listeners.forEach((fn) => fn());
  }

  function loadFromStorage() {
    if (typeof window === 'undefined') return;
    cartId = localStorage.getItem(CART_ID_KEY);
  }

  return {
    getCartId(): string | null {
      if (cartId === null && typeof window !== 'undefined') {
        loadFromStorage();
      }
      return cartId;
    },

    setCartId(id: string) {
      cartId = id;
      if (typeof window !== 'undefined') {
        localStorage.setItem(CART_ID_KEY, id);
      }
      notify();
    },

    clearCart() {
      cartId = null;
      if (typeof window !== 'undefined') {
        localStorage.removeItem(CART_ID_KEY);
      }
      notify();
    },

    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    getSnapshot(): string | null {
      return cartId;
    },

    getServerSnapshot(): string | null {
      return null;
    },
  };
}

export const cartStore = createCartStore();
