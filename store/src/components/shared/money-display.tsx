'use client';

import { useLocale } from 'next-intl';
import { formatMoney } from '@/lib/utils/format-money';

interface MoneyDisplayProps {
  amount: number;
  currency?: string;
  compareAt?: number | null;
  className?: string;
}

export function MoneyDisplay({ amount, currency = 'UAH', compareAt, className }: MoneyDisplayProps) {
  const locale = useLocale();
  const formatted = formatMoney(amount, currency, locale);
  const formattedCompare = compareAt ? formatMoney(compareAt, currency, locale) : null;

  if (formattedCompare && compareAt && compareAt > amount) {
    return (
      <div className={className}>
        <span className="font-semibold text-foreground">{formatted}</span>
        <span className="ml-2 text-sm text-muted-foreground line-through">{formattedCompare}</span>
      </div>
    );
  }

  return <span className={`font-semibold ${className ?? ''}`}>{formatted}</span>;
}
