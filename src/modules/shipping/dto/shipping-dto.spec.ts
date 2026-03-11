import { LazyMetadataStorage } from '@nestjs/graphql/dist/schema-builder/storages/lazy-metadata.storage';
import { TypeMetadataStorage } from '@nestjs/graphql/dist/schema-builder/storages/type-metadata.storage';
import { CreateShippingZoneInput } from './create-shipping-zone.input';
import { CreateShippingMethodInput } from './create-shipping-method.input';
import { CreateShippingRateInput } from './create-shipping-rate.input';
import { FulfillmentItemInput, CreateFulfillmentInput } from './create-fulfillment.input';
import {
  SearchCitiesInput,
  SearchWarehousesInput,
  GetCarrierRatesInput,
  CreateShipmentInput,
} from './carrier-inputs';

const INPUT_TYPES: Function[] = [
  CreateShippingZoneInput,
  CreateShippingMethodInput,
  CreateShippingRateInput,
  FulfillmentItemInput,
  CreateFulfillmentInput,
  SearchCitiesInput,
  SearchWarehousesInput,
  GetCarrierRatesInput,
  CreateShipmentInput,
];

describe('Shipping DTO classes', () => {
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
});
