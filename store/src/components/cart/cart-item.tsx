'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Minus, Plus, Trash2, ShoppingBag } from 'lucide-react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { MoneyDisplay } from '@/components/shared/money-display';
import { cn } from '@/lib/utils';
import { resolveMediaUrl } from '@/lib/utils/storage';
import type { CartItem as CartItemType } from '@/lib/cart/cart-provider';

interface CartItemProps {
  readonly item: CartItemType;
  readonly currencyCode: string;
  readonly onUpdateQuantity: (variantId: string, quantity: number) => void;
  readonly onRemove: (variantId: string) => void;
}

export function CartItem({ item, currencyCode, onUpdateQuantity, onRemove }: CartItemProps) {
  const locale = useLocale();
  const t = useTranslations('cart');

  return (
    <motion.div
      layout
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0, marginBottom: 0 }}
      transition={{ duration: 0.3 }}
      className="mb-4"
    >
      <div className="flex gap-4 rounded-lg border p-4">
        {/* Product image */}
        <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-md bg-muted">
          {item.imageUrl ? (
            <Image
              src={resolveMediaUrl(item.imageUrl)}
              alt={item.productName}
              fill
              sizes="96px"
              className="object-cover"
            />
          ) : (
            <div className="flex h-full items-center justify-center">
              <ShoppingBag className="h-8 w-8 text-muted-foreground" />
            </div>
          )}
        </div>

        {/* Product details */}
        <div className="flex flex-1 flex-col">
          <div className="flex items-start justify-between">
            <div>
              <Link
                href={`/${locale}/products/${item.productSlug}`}
                className="font-medium hover:underline"
              >
                {item.productName}
              </Link>
              {item.options.length > 0 && (
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {item.options.map((o) => o.value).join(' / ')}
                </p>
              )}
            </div>
            <Button
              variant="ghost"
              size="icon"
              className={cn('h-8 w-8 shrink-0 text-muted-foreground', 'hover:text-destructive')}
              onClick={() => onRemove(item.variantId)}
              aria-label={t('remove')}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>

          <div className="mt-auto flex items-center justify-between pt-2">
            {/* Quantity controls */}
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                onClick={() => onUpdateQuantity(item.variantId, Math.max(1, item.quantity - 1))}
                disabled={item.quantity <= 1}
              >
                <Minus className="h-3 w-3" />
              </Button>
              <span className="w-10 text-center text-sm font-medium">{item.quantity}</span>
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                onClick={() => onUpdateQuantity(item.variantId, item.quantity + 1)}
              >
                <Plus className="h-3 w-3" />
              </Button>
            </div>

            {/* Prices */}
            <div className="flex items-center gap-3 text-sm">
              <span className="text-muted-foreground">
                <MoneyDisplay amount={item.unitPrice} currency={currencyCode} />
              </span>
              <MoneyDisplay
                amount={item.lineTotal}
                currency={currencyCode}
                className="font-semibold"
              />
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
