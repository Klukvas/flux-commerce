'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useCart } from '@/lib/cart/use-cart';

export function CouponInput() {
  const t = useTranslations('cart');
  const { cart, applyCoupon, removeCoupon } = useCart();
  const [code, setCode] = useState('');
  const [isApplying, setIsApplying] = useState(false);

  const appliedCoupons = cart?.coupons ?? [];

  const handleApply = async () => {
    const trimmed = code.trim();
    if (!trimmed) return;

    setIsApplying(true);
    try {
      const result = await applyCoupon(trimmed);
      if (result.success) {
        toast.success(t('couponApplied'));
        setCode('');
      } else {
        toast.error(result.error ?? t('couponError'));
      }
    } finally {
      setIsApplying(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleApply();
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <Input
          placeholder={t('coupon')}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={isApplying}
          className="flex-1"
        />
        <Button
          variant="outline"
          onClick={handleApply}
          disabled={isApplying || code.trim().length === 0}
        >
          {t('applyCoupon')}
        </Button>
      </div>

      {appliedCoupons.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {appliedCoupons.map((couponCode) => (
            <Badge key={couponCode} variant="secondary" className="gap-1">
              {couponCode}
              <button
                onClick={() => removeCoupon(couponCode)}
                className="ml-0.5 rounded-full hover:bg-muted"
                aria-label={`${t('removeCoupon')} ${couponCode}`}
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}
