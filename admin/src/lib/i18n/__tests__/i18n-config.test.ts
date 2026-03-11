import { describe, it, expect } from 'vitest';
import { locales, defaultLocale, type Locale } from '../config';

describe('i18n config', () => {
  it('exports locales array with en, ru, uk', () => {
    expect(locales).toEqual(['en', 'ru', 'uk']);
  });

  it('has en as default locale', () => {
    expect(defaultLocale).toBe('en');
  });

  it('locales has exactly 3 entries', () => {
    expect(locales).toHaveLength(3);
  });

  it('Locale type includes all supported locales', () => {
    const testLocale: Locale = 'en';
    expect(locales).toContain(testLocale);

    const testLocaleRu: Locale = 'ru';
    expect(locales).toContain(testLocaleRu);

    const testLocaleUk: Locale = 'uk';
    expect(locales).toContain(testLocaleUk);
  });

  it('default locale is included in locales array', () => {
    expect(locales).toContain(defaultLocale);
  });
});
