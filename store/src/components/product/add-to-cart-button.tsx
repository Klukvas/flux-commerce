'use client';

import { useState, useCallback } from 'react';
import { Minus, Plus, Check, ShoppingCart } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCart } from '@/lib/cart/use-cart';
import { cn } from '@/lib/utils';

interface AddToCartButtonProps {
  variantId: string;
  disabled?: boolean;
  stockStatus: string;
}

export function AddToCartButton({
  variantId,
  disabled = false,
  stockStatus,
}: AddToCartButtonProps) {
  const t = useTranslations('product');
  const tCommon = useTranslations('common');
  const { addItem } = useCart();
  const [quantity, setQuantity] = useState(1);
  const [isAdding, setIsAdding] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  const isOutOfStock = stockStatus === 'OUT_OF_STOCK';
  const isDisabled = disabled || isOutOfStock || isAdding;

  const handleDecrement = useCallback(() => {
    setQuantity((prev) => Math.max(1, prev - 1));
  }, []);

  const handleIncrement = useCallback(() => {
    setQuantity((prev) => Math.min(99, prev + 1));
  }, []);

  const handleQuantityChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10);
    if (!isNaN(value) && value >= 1 && value <= 99) {
      setQuantity(value);
    }
  }, []);

  const handleAddToCart = useCallback(async () => {
    setIsAdding(true);
    try {
      await addItem(variantId, quantity);
      setShowSuccess(true);
      toast.success(t('addedToCart'));
      setTimeout(() => setShowSuccess(false), 1500);
    } catch {
      toast.error(tCommon('error'));
    } finally {
      setIsAdding(false);
    }
  }, [addItem, variantId, quantity, t, tCommon]);

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      {/* Quantity selector */}
      <div className="flex items-center">
        <label className="mr-3 text-sm font-medium">{t('quantity')}</label>
        <div className="flex items-center rounded-md border">
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={handleDecrement}
            disabled={quantity <= 1}
            className="h-9 w-9 rounded-none rounded-l-md"
            aria-label={tCommon('decreaseQuantity')}
          >
            <Minus className="h-3 w-3" />
          </Button>
          <Input
            type="number"
            min={1}
            max={99}
            value={quantity}
            onChange={handleQuantityChange}
            className="h-9 w-12 rounded-none border-x-0 border-y-0 text-center shadow-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            aria-label={t('quantity')}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={handleIncrement}
            disabled={quantity >= 99}
            className="h-9 w-9 rounded-none rounded-r-md"
            aria-label={tCommon('increaseQuantity')}
          >
            <Plus className="h-3 w-3" />
          </Button>
        </div>
      </div>

      {/* Add to cart button */}
      <Button
        onClick={handleAddToCart}
        disabled={isDisabled}
        size="lg"
        className={cn('relative min-w-[180px] overflow-hidden')}
      >
        <AnimatePresence mode="wait">
          {showSuccess ? (
            <motion.span
              key="success"
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.5 }}
              transition={{ duration: 0.15 }}
              className="flex items-center gap-2"
            >
              <Check className="h-4 w-4" />
              {t('addedToCart')}
            </motion.span>
          ) : (
            <motion.span
              key="default"
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.5 }}
              transition={{ duration: 0.15 }}
              className="flex items-center gap-2"
            >
              <ShoppingCart className="h-4 w-4" />
              {isOutOfStock ? tCommon('outOfStock') : t('addToCart')}
            </motion.span>
          )}
        </AnimatePresence>
      </Button>
    </div>
  );
}
