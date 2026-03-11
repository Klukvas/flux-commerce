import { formatMoney } from '@/lib/utils/format-money';

interface MoneyDisplayProps {
  amount: number;
  currency?: string;
  className?: string;
}

export function MoneyDisplay({ amount, currency = 'USD', className }: MoneyDisplayProps) {
  return <span className={className}>{formatMoney(amount, currency)}</span>;
}
