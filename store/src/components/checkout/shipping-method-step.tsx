'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useMutation, useQuery } from 'urql';
import { toast } from 'sonner';
import { Truck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MoneyDisplay } from '@/components/shared/money-display';
import { cn } from '@/lib/utils';
import {
  AVAILABLE_SHIPPING_METHODS_QUERY,
  SELECT_SHIPPING_METHOD_MUTATION,
} from '@/operations/checkout';

interface ShippingMethod {
  readonly id: string;
  readonly name: string;
  readonly carrier: string;
  readonly minDeliveryDays: number;
  readonly maxDeliveryDays: number;
  readonly price: number;
  readonly currencyCode: string;
}

interface ShippingMethodStepProps {
  readonly checkoutId: string;
  readonly countryCode: string;
  readonly currencyCode: string;
  readonly subtotal: number;
  readonly defaultMethodId?: string;
  readonly onComplete: () => void;
}

export function ShippingMethodStep({
  checkoutId,
  countryCode,
  currencyCode,
  subtotal,
  defaultMethodId,
  onComplete,
}: ShippingMethodStepProps) {
  const t = useTranslations('checkout');
  const [selectedId, setSelectedId] = useState<string | null>(defaultMethodId ?? null);
  const [, executeSelectMethod] = useMutation(SELECT_SHIPPING_METHOD_MUTATION);

  const [result] = useQuery({
    query: AVAILABLE_SHIPPING_METHODS_QUERY,
    variables: { countryCode, currencyCode, subtotal },
  });

  const methods: readonly ShippingMethod[] = result.data?.availableShippingMethods ?? [];

  const handleSelect = (methodId: string) => {
    setSelectedId(methodId);
  };

  const handleContinue = async () => {
    if (!selectedId) return;

    const result = await executeSelectMethod({
      checkoutId,
      shippingMethodId: selectedId,
    });

    const data = result.data?.selectShippingMethod;
    if (data?.__typename === 'Checkout') {
      onComplete();
    } else {
      toast.error(data?.message ?? 'Failed to select shipping method');
    }
  };

  if (result.fetching) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-20 animate-pulse rounded-lg bg-muted" />
        ))}
      </div>
    );
  }

  if (methods.length === 0) {
    return (
      <div className="rounded-lg border p-6 text-center">
        <Truck className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">
          No shipping methods available for this address
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">{t('selectShippingMethod')}</p>

      <div className="space-y-3">
        {methods.map((method) => (
          <button
            key={method.id}
            type="button"
            onClick={() => handleSelect(method.id)}
            className={cn(
              'flex w-full items-center justify-between rounded-lg border p-4 text-left transition-colors',
              selectedId === method.id ? 'border-primary bg-primary/5' : 'hover:bg-muted/50',
            )}
          >
            <div className="flex items-center gap-3">
              <div
                className={cn(
                  'flex h-5 w-5 items-center justify-center rounded-full border-2',
                  selectedId === method.id ? 'border-primary' : 'border-muted-foreground/30',
                )}
              >
                {selectedId === method.id && (
                  <div className="h-2.5 w-2.5 rounded-full bg-primary" />
                )}
              </div>
              <div>
                <p className="font-medium">{method.name}</p>
                <p className="text-sm text-muted-foreground">
                  {t('deliveryEstimate', {
                    min: method.minDeliveryDays,
                    max: method.maxDeliveryDays,
                  })}
                </p>
              </div>
            </div>
            <MoneyDisplay
              amount={method.price}
              currency={method.currencyCode}
              className="text-sm"
            />
          </button>
        ))}
      </div>

      <Button onClick={handleContinue} disabled={!selectedId}>
        {t('next')}
      </Button>
    </div>
  );
}
