'use client';

import { useTranslations } from 'next-intl';
import { useMutation } from 'urql';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { MoneyDisplay } from '@/components/shared/money-display';
import { useCart } from '@/lib/cart/use-cart';
import { FINALIZE_CHECKOUT_MUTATION } from '@/operations/checkout';

interface OrderReviewAddress {
  readonly firstName: string;
  readonly lastName: string;
  readonly addressLine1: string;
  readonly addressLine2?: string | null;
  readonly city: string;
  readonly state?: string | null;
  readonly postalCode: string;
  readonly countryCode: string;
  readonly phone: string;
}

interface OrderReviewStepProps {
  readonly checkoutId: string;
  readonly email: string;
  readonly shippingAddress: OrderReviewAddress | null;
  readonly shippingMethodName?: string;
  readonly subtotal: number;
  readonly shippingTotal: number;
  readonly taxTotal: number;
  readonly discountTotal: number;
  readonly grandTotal: number;
  readonly currencyCode: string;
  readonly onComplete: (order: {
    id: string;
    number: string;
    grandTotal: number;
    currencyCode: string;
  }) => void;
}

function AddressBlock({ address, label }: { address: OrderReviewAddress; label: string }) {
  return (
    <div>
      <h4 className="mb-1 text-sm font-medium">{label}</h4>
      <p className="text-sm text-muted-foreground">
        {address.firstName} {address.lastName}
        <br />
        {address.addressLine1}
        {address.addressLine2 && (
          <>
            <br />
            {address.addressLine2}
          </>
        )}
        <br />
        {address.city}
        {address.state && `, ${address.state}`} {address.postalCode}
        <br />
        {address.countryCode}
        <br />
        {address.phone}
      </p>
    </div>
  );
}

export function OrderReviewStep({
  checkoutId,
  email,
  shippingAddress,
  shippingMethodName,
  subtotal,
  shippingTotal,
  taxTotal,
  discountTotal,
  grandTotal,
  currencyCode,
  onComplete,
}: OrderReviewStepProps) {
  const t = useTranslations('checkout');
  const { cart, clearCart } = useCart();
  const [, executeFinalize] = useMutation(FINALIZE_CHECKOUT_MUTATION);

  const items = cart?.items ?? [];

  const handlePlaceOrder = async () => {
    const result = await executeFinalize({ checkoutId });
    const data = result.data?.finalizeCheckout;

    if (data?.__typename === 'Order') {
      await clearCart();
      onComplete({
        id: data.id,
        number: data.number,
        grandTotal: data.grandTotal,
        currencyCode: data.currencyCode,
      });
    } else {
      toast.error(data?.message ?? 'Failed to place order');
    }
  };

  return (
    <div className="space-y-6">
      {/* Contact */}
      <div>
        <h4 className="mb-1 text-sm font-medium">{t('email')}</h4>
        <p className="text-sm text-muted-foreground">{email}</p>
      </div>

      <Separator />

      {/* Shipping address */}
      {shippingAddress && (
        <>
          <AddressBlock address={shippingAddress} label={t('shippingStep')} />
          <Separator />
        </>
      )}

      {/* Shipping method */}
      {shippingMethodName && (
        <>
          <div>
            <h4 className="mb-1 text-sm font-medium">{t('shippingMethodStep')}</h4>
            <p className="text-sm text-muted-foreground">{shippingMethodName}</p>
          </div>
          <Separator />
        </>
      )}

      {/* Items */}
      <div>
        <h4 className="mb-2 text-sm font-medium">{t('orderSummary')}</h4>
        <div className="space-y-2">
          {items.map((item) => (
            <div key={item.variantId} className="flex items-center justify-between text-sm">
              <span>
                {item.productName}
                {item.options.length > 0 && (
                  <span className="text-muted-foreground">
                    {' '}
                    ({item.options.map((o) => o.value).join(', ')})
                  </span>
                )}
                <span className="text-muted-foreground"> x{item.quantity}</span>
              </span>
              <MoneyDisplay amount={item.lineTotal} currency={currencyCode} />
            </div>
          ))}
        </div>
      </div>

      <Separator />

      {/* Totals */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">{t('subtotal')}</span>
          <MoneyDisplay amount={subtotal} currency={currencyCode} />
        </div>
        {discountTotal > 0 && (
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Discount</span>
            <span className="text-green-600">
              -<MoneyDisplay amount={discountTotal} currency={currencyCode} />
            </span>
          </div>
        )}
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">{t('shippingMethodStep')}</span>
          <MoneyDisplay amount={shippingTotal} currency={currencyCode} />
        </div>
        {taxTotal > 0 && (
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Tax</span>
            <MoneyDisplay amount={taxTotal} currency={currencyCode} />
          </div>
        )}
        <Separator />
        <div className="flex items-center justify-between font-semibold">
          <span>Total</span>
          <MoneyDisplay amount={grandTotal} currency={currencyCode} />
        </div>
      </div>

      <Button className="w-full" size="lg" onClick={handlePlaceOrder}>
        {t('placeOrder')}
      </Button>
    </div>
  );
}
