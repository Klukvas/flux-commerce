'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useMutation, useQuery } from 'urql';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { MoneyDisplay } from '@/components/shared/money-display';
import { useCart } from '@/lib/cart/use-cart';
import { CREATE_CHECKOUT_MUTATION, CHECKOUT_QUERY } from '@/operations/checkout';
import { CheckoutSteps } from '@/components/checkout/checkout-steps';
import { EmailStep } from '@/components/checkout/email-step';
import { ShippingAddressStep } from '@/components/checkout/shipping-address-step';
import { ShippingMethodStep } from '@/components/checkout/shipping-method-step';
import { OrderReviewStep } from '@/components/checkout/order-review-step';
import { OrderConfirmation } from '@/components/checkout/order-confirmation';

const SESSION_KEY = 'eflux_checkout';

interface CheckoutState {
  readonly checkoutId: string;
  readonly cartId: string;
  readonly currentStep: number;
}

interface CompletedOrder {
  readonly id: string;
  readonly number: string;
  readonly grandTotal: number;
  readonly currencyCode: string;
}

function loadCheckoutState(): CheckoutState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.checkoutId === 'string' && typeof parsed.currentStep === 'number') {
      return parsed as CheckoutState;
    }
    return null;
  } catch {
    return null;
  }
}

function saveCheckoutState(state: CheckoutState): void {
  if (typeof window === 'undefined') return;
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(state));
}

function clearCheckoutState(): void {
  if (typeof window === 'undefined') return;
  sessionStorage.removeItem(SESSION_KEY);
}

export default function CheckoutPage() {
  const locale = useLocale();
  const t = useTranslations('checkout');
  const { cart } = useCart();

  const [checkoutId, setCheckoutId] = useState<string | null>(null);
  const [currentStep, setCurrentStep] = useState(0);
  const [completedOrder, setCompletedOrder] = useState<CompletedOrder | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const [, executeCreateCheckout] = useMutation(CREATE_CHECKOUT_MUTATION);

  const steps = useMemo(
    () => [t('emailStep'), t('shippingStep'), t('shippingMethodStep'), t('reviewStep')],
    [t],
  );

  // Restore checkout state from session storage (only if cart matches)
  useEffect(() => {
    const saved = loadCheckoutState();
    if (saved && cart?.id && saved.cartId === cart.id) {
      setCheckoutId(saved.checkoutId);
      setCurrentStep(saved.currentStep);
    } else if (saved && cart?.id && saved.cartId !== cart.id) {
      clearCheckoutState();
    }
  }, [cart?.id]);

  // Create checkout from cart on mount if not already created
  useEffect(() => {
    if (checkoutId || isCreating || !cart?.id) return;

    const createCheckout = async () => {
      setIsCreating(true);
      try {
        const result = await executeCreateCheckout({ cartId: cart.id });
        const data = result.data?.createCheckout;
        if (data?.__typename === 'Checkout') {
          setCheckoutId(data.id);
          saveCheckoutState({ checkoutId: data.id, cartId: cart.id, currentStep: 0 });
        }
      } finally {
        setIsCreating(false);
      }
    };

    createCheckout();
  }, [cart?.id, checkoutId, isCreating, executeCreateCheckout]);

  // Fetch checkout data
  const [checkoutResult] = useQuery({
    query: CHECKOUT_QUERY,
    variables: { id: checkoutId! },
    pause: !checkoutId,
  });

  const checkout = checkoutResult.data?.checkout;

  // Persist step changes
  const goToStep = useCallback(
    (step: number) => {
      setCurrentStep(step);
      if (checkoutId && cart?.id) {
        saveCheckoutState({ checkoutId, cartId: cart.id, currentStep: step });
      }
    },
    [checkoutId],
  );

  const handleStepComplete = useCallback(() => {
    goToStep(currentStep + 1);
  }, [currentStep, goToStep]);

  const handleOrderComplete = useCallback((order: CompletedOrder) => {
    clearCheckoutState();
    setCompletedOrder(order);
  }, []);

  // Show order confirmation
  if (completedOrder) {
    return (
      <OrderConfirmation
        orderNumber={completedOrder.number}
        grandTotal={completedOrder.grandTotal}
        currencyCode={completedOrder.currencyCode}
      />
    );
  }

  // Loading state
  if (!checkoutId || checkoutResult.fetching) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
        <Skeleton className="mb-8 h-8 w-48" />
        <div className="space-y-4">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex items-center gap-4">
        <Button variant="ghost" size="sm" asChild>
          <Link href={`/${locale}/cart`}>
            <ArrowLeft className="mr-1 h-4 w-4" />
            {t('backToCart')}
          </Link>
        </Button>
        <h1 className="text-2xl font-bold">{t('title')}</h1>
      </div>

      <CheckoutSteps currentStep={currentStep} steps={steps} />

      <div className="grid gap-8 lg:grid-cols-3">
        {/* Main checkout content */}
        <div className="lg:col-span-2">
          {currentStep === 0 && (
            <EmailStep
              checkoutId={checkoutId}
              defaultEmail={checkout?.email ?? undefined}
              onComplete={handleStepComplete}
            />
          )}

          {currentStep === 1 && (
            <ShippingAddressStep
              checkoutId={checkoutId}
              defaultValues={
                checkout?.shippingAddress
                  ? {
                      firstName: checkout.shippingAddress.firstName,
                      lastName: checkout.shippingAddress.lastName,
                      phone: checkout.shippingAddress.phone,
                      addressLine1: checkout.shippingAddress.addressLine1,
                      addressLine2: checkout.shippingAddress.addressLine2 ?? '',
                      city: checkout.shippingAddress.city,
                      state: checkout.shippingAddress.state ?? '',
                      postalCode: checkout.shippingAddress.postalCode,
                      countryCode: checkout.shippingAddress.countryCode,
                    }
                  : undefined
              }
              onComplete={handleStepComplete}
            />
          )}

          {currentStep === 2 && (
            <ShippingMethodStep
              checkoutId={checkoutId}
              countryCode={checkout?.shippingAddress?.countryCode ?? ''}
              currencyCode={checkout?.currencyCode ?? 'USD'}
              subtotal={checkout?.subtotal ?? 0}
              defaultMethodId={checkout?.shippingMethodId ?? undefined}
              onComplete={handleStepComplete}
            />
          )}

          {currentStep === 3 && (
            <OrderReviewStep
              checkoutId={checkoutId}
              email={checkout?.email ?? ''}
              shippingAddress={checkout?.shippingAddress ?? null}
              subtotal={checkout?.subtotal ?? 0}
              shippingTotal={checkout?.shippingTotal ?? 0}
              taxTotal={checkout?.taxTotal ?? 0}
              discountTotal={checkout?.discountTotal ?? 0}
              grandTotal={checkout?.grandTotal ?? 0}
              currencyCode={checkout?.currencyCode ?? 'USD'}
              onComplete={handleOrderComplete}
            />
          )}
        </div>

        {/* Order summary sidebar (desktop) */}
        <aside className="hidden lg:block">
          <div className="sticky top-24 rounded-lg border p-6">
            <h2 className="mb-4 text-lg font-semibold">{t('orderSummary')}</h2>

            <div className="space-y-3">
              {cart?.items.map((item) => (
                <div key={item.variantId} className="flex items-center justify-between text-sm">
                  <span className="flex-1 truncate">
                    {item.productName}
                    <span className="text-muted-foreground"> x{item.quantity}</span>
                  </span>
                  <MoneyDisplay
                    amount={item.lineTotal}
                    currency={cart.currencyCode}
                    className="ml-2 shrink-0"
                  />
                </div>
              ))}
            </div>

            <Separator className="my-4" />

            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">{t('subtotal')}</span>
                <MoneyDisplay
                  amount={checkout?.subtotal ?? cart?.subtotal ?? 0}
                  currency={checkout?.currencyCode ?? cart?.currencyCode ?? 'USD'}
                />
              </div>

              {(checkout?.shippingTotal ?? 0) > 0 && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">{t('shippingMethodStep')}</span>
                  <MoneyDisplay
                    amount={checkout?.shippingTotal ?? 0}
                    currency={checkout?.currencyCode ?? 'USD'}
                  />
                </div>
              )}

              <Separator />

              <div className="flex items-center justify-between font-semibold">
                <span>{t('total')}</span>
                <MoneyDisplay
                  amount={checkout?.grandTotal ?? cart?.total ?? 0}
                  currency={checkout?.currencyCode ?? cart?.currencyCode ?? 'USD'}
                />
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
