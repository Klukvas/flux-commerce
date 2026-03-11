const COMPARE_KEY = 'efluxcom_compare';
const MAX_COMPARE = 4;

const EMPTY_IDS: string[] = [];

function createCompareStore() {
  let productIds: string[] = EMPTY_IDS;
  const listeners = new Set<() => void>();
  let loaded = false;

  function notify() {
    listeners.forEach((fn) => fn());
  }

  function persist() {
    if (typeof window !== 'undefined') {
      localStorage.setItem(COMPARE_KEY, JSON.stringify(productIds));
    }
  }

  function load() {
    if (loaded || typeof window === 'undefined') return;
    try {
      const raw = localStorage.getItem(COMPARE_KEY);
      productIds = raw ? JSON.parse(raw) : [];
    } catch {
      productIds = [];
    }
    loaded = true;
  }

  return {
    getProductIds(): string[] {
      load();
      return productIds;
    },

    has(productId: string): boolean {
      load();
      return productIds.includes(productId);
    },

    toggle(productId: string): boolean {
      load();
      if (productIds.includes(productId)) {
        productIds = productIds.filter((id) => id !== productId);
        persist();
        notify();
        return false;
      }
      if (productIds.length >= MAX_COMPARE) {
        return false;
      }
      productIds = [...productIds, productId];
      persist();
      notify();
      return true;
    },

    remove(productId: string) {
      load();
      productIds = productIds.filter((id) => id !== productId);
      persist();
      notify();
    },

    clear() {
      productIds = [];
      persist();
      notify();
    },

    get count(): number {
      load();
      return productIds.length;
    },

    get isFull(): boolean {
      load();
      return productIds.length >= MAX_COMPARE;
    },

    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    getSnapshot(): string[] {
      return productIds;
    },

    getServerSnapshot(): string[] {
      return EMPTY_IDS;
    },
  };
}

export const compareStore = createCompareStore();
