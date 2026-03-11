'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { MoneyDisplay } from '@/components/shared/money-display';
import { useCart } from '@/lib/cart/use-cart';

export function CartSummary() {
  const locale = useLocale();
  const t = useTranslations('cart');
  const { cart } = useCart();

  if (!cart) return null;

  return (
    <div className="rounded-lg border p-6">
      <h2 className="mb-4 text-lg font-semibold">{t('title')}</h2>

      <div className="space-y-3">
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">{t('subtotal')}</span>
          <MoneyDisplay amount={cart.subtotal} currency={cart.currencyCode} />
        </div>

        {cart.discountTotal > 0 && (
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">{t('discount')}</span>
            <span className="text-green-600">
              -<MoneyDisplay amount={cart.discountTotal} currency={cart.currencyCode} />
            </span>
          </div>
        )}

        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">{t('shipping')}</span>
          <span className="text-sm text-muted-foreground">{t('calculatedAtCheckout')}</span>
        </div>

        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">{t('tax')}</span>
          <span className="text-sm text-muted-foreground">{t('calculatedAtCheckout')}</span>
        </div>

        <Separator />

        <div className="flex items-center justify-between font-semibold">
          <span>{t('total')}</span>
          <MoneyDisplay amount={cart.total} currency={cart.currencyCode} />
        </div>
      </div>

      <Button className="mt-6 w-full" size="lg" asChild>
        <Link href={`/${locale}/checkout`}>{t('checkout')}</Link>
      </Button>
    </div>
  );
}
