import { PaymentError } from '../../../common/errors/payment.error.js';

const ALPHA3_TO_NUMERIC: ReadonlyMap<string, number> = new Map([
  ['UAH', 980],
  ['USD', 840],
  ['EUR', 978],
  ['GBP', 826],
  ['PLN', 985],
]);

const NUMERIC_TO_ALPHA3: ReadonlyMap<number, string> = new Map(
  [...ALPHA3_TO_NUMERIC.entries()].map(([alpha, num]) => [num, alpha]),
);

export function toMonobankCurrency(alpha3: string): number {
  const code = ALPHA3_TO_NUMERIC.get(alpha3.toUpperCase());
  if (code === undefined) {
    throw new PaymentError(`Unsupported Monobank currency: ${alpha3}`);
  }
  return code;
}

export function fromMonobankCurrency(numeric: number): string {
  const code = NUMERIC_TO_ALPHA3.get(numeric);
  if (code === undefined) {
    throw new PaymentError(`Unknown Monobank numeric currency code: ${numeric}`);
  }
  return code;
}
