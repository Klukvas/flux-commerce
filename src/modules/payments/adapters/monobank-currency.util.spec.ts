import { toMonobankCurrency, fromMonobankCurrency } from './monobank-currency.util';
import { PaymentError } from '../../../common/errors/payment.error';

describe('monobank-currency.util', () => {
  describe('toMonobankCurrency', () => {
    it.each([
      ['UAH', 980],
      ['USD', 840],
      ['EUR', 978],
      ['GBP', 826],
      ['PLN', 985],
    ])('should map %s to %i', (alpha3, expected) => {
      expect(toMonobankCurrency(alpha3)).toBe(expected);
    });

    it('should be case-insensitive', () => {
      expect(toMonobankCurrency('uah')).toBe(980);
      expect(toMonobankCurrency('Usd')).toBe(840);
    });

    it('should throw PaymentError for unsupported currency', () => {
      expect(() => toMonobankCurrency('JPY')).toThrow(PaymentError);
      expect(() => toMonobankCurrency('JPY')).toThrow('Unsupported Monobank currency: JPY');
    });
  });

  describe('fromMonobankCurrency', () => {
    it.each([
      [980, 'UAH'],
      [840, 'USD'],
      [978, 'EUR'],
      [826, 'GBP'],
      [985, 'PLN'],
    ])('should map %i to %s', (numeric, expected) => {
      expect(fromMonobankCurrency(numeric)).toBe(expected);
    });

    it('should throw PaymentError for unknown numeric code', () => {
      expect(() => fromMonobankCurrency(999)).toThrow(PaymentError);
      expect(() => fromMonobankCurrency(999)).toThrow('Unknown Monobank numeric currency code: 999');
    });
  });
});
