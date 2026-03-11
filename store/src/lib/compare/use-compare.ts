'use client';

import { useSyncExternalStore, useCallback } from 'react';
import { compareStore } from './compare-store';

export function useCompare() {
  const productIds = useSyncExternalStore(
    compareStore.subscribe,
    compareStore.getSnapshot,
    compareStore.getServerSnapshot,
  );

  const toggle = useCallback((productId: string) => {
    return compareStore.toggle(productId);
  }, []);

  const has = useCallback((productId: string) => {
    return compareStore.has(productId);
  }, []);

  const remove = useCallback((productId: string) => {
    compareStore.remove(productId);
  }, []);

  const clear = useCallback(() => {
    compareStore.clear();
  }, []);

  return {
    productIds,
    count: productIds.length,
    isFull: productIds.length >= 4,
    toggle,
    has,
    remove,
    clear,
  };
}
