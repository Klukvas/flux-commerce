import { LazyMetadataStorage } from '@nestjs/graphql/dist/schema-builder/storages/lazy-metadata.storage';
import { TypeMetadataStorage } from '@nestjs/graphql/dist/schema-builder/storages/type-metadata.storage';
import { ShippingZoneModel } from './shipping-zone.model';
import { ShippingMethodModel } from './shipping-method.model';
import { ShippingRateModel } from './shipping-rate.model';
import { ShippingMethodQuote } from './shipping-method-quote.model';
import { FulfillmentModel } from './fulfillment.model';
import { FulfillmentItemModel } from './fulfillment-item.model';
import {
  CreateShippingZoneSuccess,
  CreateShippingMethodSuccess,
  CreateShippingRateSuccess,
  CreateFulfillmentSuccess,
  UpdateFulfillmentStatusSuccess,
} from './shipping-payloads.model';

const MODEL_TYPES: Function[] = [
  ShippingZoneModel,
  ShippingMethodModel,
  ShippingRateModel,
  ShippingMethodQuote,
  FulfillmentModel,
  FulfillmentItemModel,
  CreateShippingZoneSuccess,
  CreateShippingMethodSuccess,
  CreateShippingRateSuccess,
  CreateFulfillmentSuccess,
  UpdateFulfillmentStatusSuccess,
];

describe('Shipping models', () => {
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
