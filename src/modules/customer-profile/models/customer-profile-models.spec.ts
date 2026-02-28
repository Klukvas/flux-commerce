import { LazyMetadataStorage } from '@nestjs/graphql/dist/schema-builder/storages/lazy-metadata.storage';
import { TypeMetadataStorage } from '@nestjs/graphql/dist/schema-builder/storages/type-metadata.storage';
import { CustomerProfileModel } from './customer-profile.model';
import { CustomerAddressModel } from './customer-address.model';
import { CustomerPreferenceModel } from './customer-preference.model';
import {
  UpdateProfileSuccess,
  AddAddressSuccess,
  UpdateAddressSuccess,
  DeleteAddressSuccess,
  UpdatePreferencesSuccess,
} from './customer-profile-payloads.model';

const MODEL_TYPES: Function[] = [
  CustomerProfileModel,
  CustomerAddressModel,
  CustomerPreferenceModel,
  UpdateProfileSuccess,
  AddAddressSuccess,
  UpdateAddressSuccess,
  DeleteAddressSuccess,
  UpdatePreferencesSuccess,
];

describe('Customer Profile models', () => {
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
