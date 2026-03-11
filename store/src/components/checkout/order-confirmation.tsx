'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { motion } from 'framer-motion';
import { CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MoneyDisplay } from '@/components/shared/money-display';

interface OrderConfirmationProps {
  readonly orderNumber: string;
  readonly grandTotal: number;
  readonly currencyCode: string;
}

export function OrderConfirmation({
  orderNumber,
  grandTotal,
  currencyCode,
}: OrderConfirmationProps) {
  const locale = useLocale();
  const t = useTranslations('checkout');

  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', stiffness: 200, damping: 15 }}
        className="mb-6 inline-flex"
      >
        <CheckCircle className="h-16 w-16 text-green-500" />
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
      >
        <h1 className="mb-2 text-2xl font-bold">{t('confirmation')}</h1>
        <p className="mb-6 text-muted-foreground">{t('confirmationMessage')}</p>

        <div className="mb-8 rounded-lg border p-6">
          <p className="text-sm text-muted-foreground">
            {t('orderNumber', { number: orderNumber })}
          </p>
          <div className="mt-2">
            <MoneyDisplay
              amount={grandTotal}
              currency={currencyCode}
              className="text-xl"
            />
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Button asChild>
            <Link href={`/${locale}/account/orders`}>
              View Order
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href={`/${locale}/catalog`}>
              Continue Shopping
            </Link>
          </Button>
        </div>
      </motion.div>
    </div>
  );
}
