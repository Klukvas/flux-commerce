import { LazyMetadataStorage } from '@nestjs/graphql/dist/schema-builder/storages/lazy-metadata.storage';
import { TypeMetadataStorage } from '@nestjs/graphql/dist/schema-builder/storages/type-metadata.storage';
import { CreatePaymentIntentInput, createPaymentIntentSchema } from './create-payment-intent.input';
import { ProcessRefundInput, processRefundSchema } from './process-refund.input';

const INPUT_TYPES: Function[] = [CreatePaymentIntentInput, ProcessRefundInput];

describe('Payments DTO classes', () => {
  it('should instantiate all input types', () => {
    for (const InputClass of INPUT_TYPES) {
      expect(new InputClass()).toBeDefined();
    }
  });

  it('should resolve all @Field type factory functions', () => {
    LazyMetadataStorage.load(INPUT_TYPES);

    const storage = TypeMetadataStorage as unknown as {
      metadataByTargetCollection: {
        get(target: Function): {
          fields: { getAll(): Array<{ typeFn?: () => unknown }> };
        };
      };
    };

    for (const type of INPUT_TYPES) {
      const targetMeta = storage.metadataByTargetCollection.get(type);
      const fields = targetMeta.fields.getAll();
      for (const field of fields) {
        if (field.typeFn) {
          expect(() => field.typeFn!()).not.toThrow();
        }
      }
    }
  });

  describe('createPaymentIntentSchema', () => {
    it('should accept valid input', () => {
      const result = createPaymentIntentSchema.safeParse({
        orderId: '550e8400-e29b-41d4-a716-446655440000',
        amount: 5000,
        currencyCode: 'usd',
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.currencyCode).toBe('USD');
      }
    });

    it('should reject non-UUID orderId', () => {
      const result = createPaymentIntentSchema.safeParse({
        orderId: 'not-a-uuid',
        amount: 5000,
        currencyCode: 'USD',
      });

      expect(result.success).toBe(false);
    });

    it('should reject non-positive amount', () => {
      const result = createPaymentIntentSchema.safeParse({
        orderId: '550e8400-e29b-41d4-a716-446655440000',
        amount: 0,
        currencyCode: 'USD',
      });

      expect(result.success).toBe(false);
    });

    it('should reject currency code not exactly 3 characters', () => {
      const result = createPaymentIntentSchema.safeParse({
        orderId: '550e8400-e29b-41d4-a716-446655440000',
        amount: 1000,
        currencyCode: 'US',
      });

      expect(result.success).toBe(false);
    });

    it('should default provider to stripe when not specified', () => {
      const result = createPaymentIntentSchema.safeParse({
        orderId: '550e8400-e29b-41d4-a716-446655440000',
        amount: 5000,
        currencyCode: 'USD',
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.provider).toBe('stripe');
      }
    });

    it('should accept monobank as provider', () => {
      const result = createPaymentIntentSchema.safeParse({
        orderId: '550e8400-e29b-41d4-a716-446655440000',
        amount: 5000,
        currencyCode: 'UAH',
        provider: 'monobank',
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.provider).toBe('monobank');
      }
    });

    it('should reject unknown provider', () => {
      const result = createPaymentIntentSchema.safeParse({
        orderId: '550e8400-e29b-41d4-a716-446655440000',
        amount: 5000,
        currencyCode: 'USD',
        provider: 'paypal',
      });

      expect(result.success).toBe(false);
    });
  });

  describe('processRefundSchema', () => {
    it('should accept valid input with reason', () => {
      const result = processRefundSchema.safeParse({
        orderId: '550e8400-e29b-41d4-a716-446655440000',
        amount: 2000,
        reason: 'Defective item',
      });

      expect(result.success).toBe(true);
    });

    it('should accept valid input without reason', () => {
      const result = processRefundSchema.safeParse({
        orderId: '550e8400-e29b-41d4-a716-446655440000',
        amount: 2000,
      });

      expect(result.success).toBe(true);
    });

    it('should reject reason longer than 500 characters', () => {
      const result = processRefundSchema.safeParse({
        orderId: '550e8400-e29b-41d4-a716-446655440000',
        amount: 2000,
        reason: 'x'.repeat(501),
      });

      expect(result.success).toBe(false);
    });
  });
});
