export function formatMoney(
  amount: number,
  currency = 'USD',
  locale = 'en-US',
): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
  }).format(amount / 100);
}

export function formatMoneyFromCents(
  cents: number,
  currency = 'USD',
): string {
  return formatMoney(cents, currency);
}
