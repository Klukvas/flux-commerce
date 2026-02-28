import { LazyMetadataStorage } from '@nestjs/graphql/dist/schema-builder/storages/lazy-metadata.storage';
import { TypeMetadataStorage } from '@nestjs/graphql/dist/schema-builder/storages/type-metadata.storage';
import { PaymentIntentModel } from './payment-intent.model';
import { PaymentTransactionModel } from './payment-transaction.model';
import { RefundModel } from './refund.model';
import { PaymentIntentSuccess, RefundPaymentSuccess } from './payment-payloads.model';
import {
  PaymentIntentStatus,
  PaymentTransactionType,
  PaymentTransactionStatus,
  RefundStatus,
  PaymentWebhookLogStatus,
} from './payment-enums';

const MODEL_TYPES: Function[] = [
  PaymentIntentModel,
  PaymentTransactionModel,
  RefundModel,
  PaymentIntentSuccess,
  RefundPaymentSuccess,
];

describe('Payments models', () => {
  it('should instantiate all model classes', () => {
    for (const ModelClass of MODEL_TYPES) {
      expect(new ModelClass()).toBeDefined();
    }
  });

  it('should export all payment enum types from payment-enums', () => {
    expect(PaymentIntentStatus).toBeDefined();
    expect(PaymentTransactionType).toBeDefined();
    expect(PaymentTransactionStatus).toBeDefined();
    expect(RefundStatus).toBeDefined();
    expect(PaymentWebhookLogStatus).toBeDefined();
  });

  it('should resolve all @Field type factory functions', () => {
    LazyMetadataStorage.load(MODEL_TYPES);

    const storage = TypeMetadataStorage as unknown as {
      metadataByTargetCollection: {
        get(target: Function): {
          fields: { getAll(): Array<{ typeFn?: () => unknown }> };
        };
      };
    };

    for (const type of MODEL_TYPES) {
      const targetMeta = storage.metadataByTargetCollection.get(type);
      const fields = targetMeta.fields.getAll();
      for (const field of fields) {
        if (field.typeFn) {
          expect(() => field.typeFn!()).not.toThrow();
        }
      }
    }
  });
});
