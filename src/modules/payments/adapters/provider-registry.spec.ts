import { ProviderRegistry } from './provider-registry';
import { PaymentError } from '../../../common/errors/payment.error';
import type { PaymentProviderAdapter } from './payment-provider.interface';

describe('ProviderRegistry', () => {
  const mockStripe = {
    providerName: 'stripe',
  } as PaymentProviderAdapter;

  const mockMonobank = {
    providerName: 'monobank',
  } as PaymentProviderAdapter;

  let registry: ProviderRegistry;

  beforeEach(() => {
    registry = new ProviderRegistry([mockStripe, mockMonobank]);
  });

  describe('get', () => {
    it('should return the stripe adapter', () => {
      expect(registry.get('stripe')).toBe(mockStripe);
    });

    it('should return the monobank adapter', () => {
      expect(registry.get('monobank')).toBe(mockMonobank);
    });

    it('should throw PaymentError for unknown provider', () => {
      expect(() => registry.get('paypal')).toThrow(PaymentError);
      expect(() => registry.get('paypal')).toThrow('Unknown payment provider: paypal');
    });
  });

  describe('has', () => {
    it('should return true for registered providers', () => {
      expect(registry.has('stripe')).toBe(true);
      expect(registry.has('monobank')).toBe(true);
    });

    it('should return false for unknown providers', () => {
      expect(registry.has('paypal')).toBe(false);
    });
  });

  describe('constructor', () => {
    it('should handle empty adapter list', () => {
      const emptyRegistry = new ProviderRegistry([]);
      expect(emptyRegistry.has('stripe')).toBe(false);
    });

    it('should handle single adapter', () => {
      const singleRegistry = new ProviderRegistry([mockStripe]);
      expect(singleRegistry.has('stripe')).toBe(true);
      expect(singleRegistry.has('monobank')).toBe(false);
    });

    it('should throw on duplicate provider names', () => {
      const duplicate = { providerName: 'stripe' } as PaymentProviderAdapter;
      expect(() => new ProviderRegistry([mockStripe, duplicate])).toThrow(
        'Duplicate payment provider registered: stripe',
      );
    });
  });
});
