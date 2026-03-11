const WISHLIST_KEY = 'efluxcom_wishlist';

export interface WishlistItem {
  productId: string;
  addedAt: string;
}

function createWishlistStore() {
  let items: WishlistItem[] = [];
  const listeners = new Set<() => void>();
  let loaded = false;

  function notify() {
    listeners.forEach((fn) => fn());
  }

  function persist() {
    if (typeof window !== 'undefined') {
      localStorage.setItem(WISHLIST_KEY, JSON.stringify(items));
    }
  }

  function load() {
    if (loaded || typeof window === 'undefined') return;
    try {
      const raw = localStorage.getItem(WISHLIST_KEY);
      items = raw ? JSON.parse(raw) : [];
    } catch {
      items = [];
    }
    loaded = true;
  }

  return {
    getItems(): WishlistItem[] {
      load();
      return items;
    },

    has(productId: string): boolean {
      load();
      return items.some((i) => i.productId === productId);
    },

    toggle(productId: string) {
      load();
      const exists = items.some((i) => i.productId === productId);
      items = exists
        ? items.filter((i) => i.productId !== productId)
        : [...items, { productId, addedAt: new Date().toISOString() }];
      persist();
      notify();
    },

    remove(productId: string) {
      load();
      items = items.filter((i) => i.productId !== productId);
      persist();
      notify();
    },

    clear() {
      items = [];
      persist();
      notify();
    },

    get count(): number {
      load();
      return items.length;
    },

    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    getSnapshot(): WishlistItem[] {
      return items;
    },

    getServerSnapshot(): WishlistItem[] {
      return [];
    },
  };
}

export const wishlistStore = createWishlistStore();
