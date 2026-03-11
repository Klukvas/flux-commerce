'use client';

import { useSyncExternalStore, useCallback } from 'react';
import { wishlistStore, type WishlistItem } from './wishlist-store';

export function useWishlist() {
  const items = useSyncExternalStore(
    wishlistStore.subscribe,
    wishlistStore.getSnapshot,
    wishlistStore.getServerSnapshot,
  );

  const toggle = useCallback((productId: string) => {
    wishlistStore.toggle(productId);
  }, []);

  const has = useCallback((productId: string) => {
    return wishlistStore.has(productId);
  }, []);

  const remove = useCallback((productId: string) => {
    wishlistStore.remove(productId);
  }, []);

  const clear = useCallback(() => {
    wishlistStore.clear();
  }, []);

  return {
    items: items as WishlistItem[],
    count: (items as WishlistItem[]).length,
    toggle,
    has,
    remove,
    clear,
  };
}
