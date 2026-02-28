import { LazyMetadataStorage } from '@nestjs/graphql/dist/schema-builder/storages/lazy-metadata.storage';
import { TypeMetadataStorage } from '@nestjs/graphql/dist/schema-builder/storages/type-metadata.storage';
import {
  FieldErrorType,
  GqlValidationError,
  GqlNotFoundError,
  GqlInsufficientStockError,
  GqlCouponError,
  GqlCheckoutError,
  GqlOrderStateError,
  GqlPaymentError,
} from './shared-payloads.model';

const MODEL_TYPES: Function[] = [
  FieldErrorType,
  GqlValidationError,
  GqlNotFoundError,
  GqlInsufficientStockError,
  GqlCouponError,
  GqlCheckoutError,
  GqlOrderStateError,
  GqlPaymentError,
];

describe('Shared payload models', () => {
  it('should instantiate all model classes', () => {
    for (const ModelClass of MODEL_TYPES) {
      expect(new ModelClass()).toBeDefined();
    }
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
