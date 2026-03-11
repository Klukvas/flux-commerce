import { describe, it, expect } from 'vitest';
import { formatMoney, formatMoneyFromCents } from '../format-money';

describe('formatMoney', () => {
  it('formats cents to USD by default', () => {
    expect(formatMoney(1999)).toBe('$19.99');
  });

  it('formats zero amount', () => {
    expect(formatMoney(0)).toBe('$0.00');
  });

  it('formats negative amounts', () => {
    expect(formatMoney(-500)).toBe('-$5.00');
  });

  it('formats large amounts', () => {
    expect(formatMoney(999999)).toBe('$9,999.99');
  });

  it('formats with EUR currency', () => {
    const result = formatMoney(1500, 'EUR', 'de-DE');
    expect(result).toMatch(/15/);
  });

  it('formats with custom locale', () => {
    const result = formatMoney(1000, 'USD', 'en-US');
    expect(result).toBe('$10.00');
  });

  it('handles single cent', () => {
    expect(formatMoney(1)).toBe('$0.01');
  });
});

describe('formatMoneyFromCents', () => {
  it('delegates to formatMoney', () => {
    expect(formatMoneyFromCents(2500)).toBe('$25.00');
  });

  it('accepts currency parameter', () => {
    const result = formatMoneyFromCents(1000, 'GBP');
    expect(result).toMatch(/10/);
  });
});
