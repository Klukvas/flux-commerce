'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { ShoppingBag } from 'lucide-react';
import { AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/shared/empty-state';
import { CartItem } from '@/components/cart/cart-item';
import { CouponInput } from '@/components/cart/coupon-input';
import { CartSummary } from '@/components/cart/cart-summary';
import { useCart } from '@/lib/cart/use-cart';

export default function CartPage() {
  const locale = useLocale();
  const t = useTranslations('cart');
  const { cart, isLoading, updateQuantity, removeItem } = useCart();

  const items = cart?.items ?? [];

  if (!isLoading && items.length === 0) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <h1 className="mb-8 text-2xl font-bold">{t('title')}</h1>
        <EmptyState
          icon={ShoppingBag}
          title={t('empty')}
          description={t('emptyMessage')}
          action={{ label: t('continueShopping'), href: `/${locale}/catalog` }}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t('title')}</h1>
        <Button variant="ghost" asChild>
          <Link href={`/${locale}/catalog`}>{t('continueShopping')}</Link>
        </Button>
      </div>

      <div className="grid gap-8 lg:grid-cols-3">
        {/* Cart items */}
        <div className="lg:col-span-2">
          <AnimatePresence initial={false}>
            {items.map((item) => (
              <CartItem
                key={item.variantId}
                item={item}
                currencyCode={cart?.currencyCode ?? 'USD'}
                onUpdateQuantity={updateQuantity}
                onRemove={removeItem}
              />
            ))}
          </AnimatePresence>

          {/* Coupon input */}
          <div className="mt-6">
            <CouponInput />
          </div>
        </div>

        {/* Cart summary sidebar */}
        <div>
          <CartSummary />
        </div>
      </div>
    </div>
  );
}
