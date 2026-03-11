const LOCALE_MAP: Record<string, string> = {
  en: 'en-US',
  uk: 'uk-UA',
  ru: 'ru-RU',
};

export function formatMoney(
  amount: number,
  currency = 'UAH',
  locale = 'en',
): string {
  const resolvedLocale = LOCALE_MAP[locale] ?? locale;
  return new Intl.NumberFormat(resolvedLocale, {
    style: 'currency',
    currency,
  }).format(amount / 100);
}

export function formatMoneyFromCents(
  cents: number,
  currency = 'UAH',
  locale = 'en',
): string {
  return formatMoney(cents, currency, locale);
}
