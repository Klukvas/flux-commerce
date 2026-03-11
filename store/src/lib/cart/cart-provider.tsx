'use client';

import {
  createContext,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { useMutation, useQuery } from 'urql';
import { cartStore } from './cart-store';
import {
  CART_QUERY,
  CREATE_CART_MUTATION,
  ADD_TO_CART_MUTATION,
  UPDATE_CART_ITEM_MUTATION,
  REMOVE_CART_ITEM_MUTATION,
  CLEAR_CART_MUTATION,
  APPLY_COUPON_MUTATION,
  REMOVE_COUPON_MUTATION,
} from '@/operations/cart';

export interface CartItem {
  variantId: string;
  productName: string;
  variantSku: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  imageUrl: string | null;
  productSlug: string;
  options: Array<{ name: string; value: string }>;
}

export interface Cart {
  id: string;
  items: CartItem[];
  subtotal: number;
  discountTotal: number;
  total: number;
  currencyCode: string;
  itemCount: number;
  coupons: string[];
}

export interface CartContextValue {
  cart: Cart | null;
  isLoading: boolean;
  itemCount: number;
  addItem: (variantId: string, quantity?: number) => Promise<void>;
  updateQuantity: (variantId: string, quantity: number) => Promise<void>;
  removeItem: (variantId: string) => Promise<void>;
  clearCart: () => Promise<void>;
  applyCoupon: (code: string) => Promise<{ success: boolean; error?: string }>;
  removeCoupon: (code: string) => Promise<void>;
}

export const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const cartId = useSyncExternalStore(
    cartStore.subscribe,
    cartStore.getSnapshot,
    cartStore.getServerSnapshot,
  );

  const pendingCreateRef = useRef(false);
  const [optimisticCount, setOptimisticCount] = useState(0);

  const [cartResult, reexecuteQuery] = useQuery({
    query: CART_QUERY,
    variables: { id: cartId! },
    pause: !cartId,
  });

  const [, executeCreateCart] = useMutation(CREATE_CART_MUTATION);
  const [, executeAddToCart] = useMutation(ADD_TO_CART_MUTATION);
  const [, executeUpdateItem] = useMutation(UPDATE_CART_ITEM_MUTATION);
  const [, executeRemoveItem] = useMutation(REMOVE_CART_ITEM_MUTATION);
  const [, executeClearCart] = useMutation(CLEAR_CART_MUTATION);
  const [, executeApplyCoupon] = useMutation(APPLY_COUPON_MUTATION);
  const [, executeRemoveCoupon] = useMutation(REMOVE_COUPON_MUTATION);

  // Load cart ID from localStorage on mount
  useEffect(() => {
    cartStore.getCartId();
  }, []);

  const ensureCart = useCallback(async (): Promise<string> => {
    const existing = cartStore.getCartId();
    if (existing) return existing;

    if (pendingCreateRef.current) {
      // Wait for pending create to finish (max 10 seconds)
      return new Promise((resolve, reject) => {
        const maxWaitMs = 10_000;
        const startTime = Date.now();
        const interval = setInterval(() => {
          const id = cartStore.getCartId();
          if (id) {
            clearInterval(interval);
            resolve(id);
          } else if (Date.now() - startTime > maxWaitMs) {
            clearInterval(interval);
            reject(new Error('Cart creation timed out'));
          }
        }, 50);
      });
    }

    pendingCreateRef.current = true;
    try {
      const currencyCode = process.env.NEXT_PUBLIC_DEFAULT_CURRENCY ?? 'UAH';
      const result = await executeCreateCart({ currencyCode });
      const data = result.data?.createCart;
      if (data?.__typename === 'Cart') {
        cartStore.setCartId(data.id);
        return data.id;
      }
      throw new Error('Failed to create cart');
    } finally {
      pendingCreateRef.current = false;
    }
  }, [executeCreateCart]);

  const addItem = useCallback(
    async (variantId: string, quantity = 1) => {
      setOptimisticCount((c) => c + quantity);
      try {
        const id = await ensureCart();
        const result = await executeAddToCart({ cartId: id, variantId, quantity });
        if (result.error) {
          throw new Error(result.error.message);
        }
        reexecuteQuery({ requestPolicy: 'network-only' });
      } finally {
        setOptimisticCount((c) => c - quantity);
      }
    },
    [ensureCart, executeAddToCart, reexecuteQuery],
  );

  const updateQuantity = useCallback(
    async (variantId: string, quantity: number) => {
      if (!cartId) return;
      await executeUpdateItem({ cartId, variantId, quantity });
      reexecuteQuery({ requestPolicy: 'network-only' });
    },
    [cartId, executeUpdateItem, reexecuteQuery],
  );

  const removeItem = useCallback(
    async (variantId: string) => {
      if (!cartId) return;
      await executeRemoveItem({ cartId, variantId });
      reexecuteQuery({ requestPolicy: 'network-only' });
    },
    [cartId, executeRemoveItem, reexecuteQuery],
  );

  const clearCartAction = useCallback(async () => {
    if (!cartId) return;
    await executeClearCart({ cartId });
    cartStore.clearCart();
  }, [cartId, executeClearCart]);

  const applyCoupon = useCallback(
    async (code: string) => {
      if (!cartId) return { success: false, error: 'No cart' };
      const result = await executeApplyCoupon({ cartId, code });
      const data = result.data?.applyCoupon;
      if (data?.__typename === 'Cart') {
        reexecuteQuery({ requestPolicy: 'network-only' });
        return { success: true };
      }
      return { success: false, error: data?.message ?? 'Failed to apply coupon' };
    },
    [cartId, executeApplyCoupon, reexecuteQuery],
  );

  const removeCoupon = useCallback(
    async (code: string) => {
      if (!cartId) return;
      await executeRemoveCoupon({ cartId, code });
      reexecuteQuery({ requestPolicy: 'network-only' });
    },
    [cartId, executeRemoveCoupon, reexecuteQuery],
  );

  const rawCart = cartResult.data?.cart;
  const cart: Cart | null = rawCart
    ? {
        id: rawCart.id,
        items: rawCart.items.map((item: Record<string, unknown>) => ({
          variantId: item.variantId,
          productName: item.productName,
          variantSku: item.variantSku,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          lineTotal: item.lineTotal,
          imageUrl: item.imageUrl ?? null,
          productSlug: item.productSlug,
          options: item.options ?? [],
        })),
        subtotal: rawCart.subtotal,
        discountTotal: rawCart.discountTotal,
        total: rawCart.total,
        currencyCode: rawCart.currencyCode,
        itemCount: rawCart.items.reduce(
          (acc: number, item: { quantity: number }) => acc + item.quantity,
          0,
        ),
        coupons: rawCart.coupons?.map((c: { code: string }) => c.code) ?? [],
      }
    : null;

  const itemCount = (cart?.itemCount ?? 0) + optimisticCount;

  const value: CartContextValue = {
    cart,
    isLoading: cartResult.fetching,
    itemCount,
    addItem,
    updateQuantity,
    removeItem,
    clearCart: clearCartAction,
    applyCoupon,
    removeCoupon,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
