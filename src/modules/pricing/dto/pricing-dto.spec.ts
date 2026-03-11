import { LazyMetadataStorage } from '@nestjs/graphql/dist/schema-builder/storages/lazy-metadata.storage';
import { TypeMetadataStorage } from '@nestjs/graphql/dist/schema-builder/storages/type-metadata.storage';
import { CreateCurrencyInput } from './create-currency.input';
import { CreatePriceListInput } from './create-price-list.input';
import { CreateDiscountInput } from './create-discount.input';
import { UpdateCurrencyInput } from './update-currency.input';
import { UpdateDiscountInput } from './update-discount.input';
import { CreateCouponInput } from './create-coupon.input';
import { CreateTaxCategoryInput } from './create-tax-category.input';
import { CreateTaxRateInput } from './create-tax-rate.input';
import { CreateTaxZoneInput } from './create-tax-zone.input';
import { SetVariantPriceInput } from './set-variant-price.input';

const INPUT_TYPES: Function[] = [
  CreateCurrencyInput,
  UpdateCurrencyInput,
  CreatePriceListInput,
  CreateDiscountInput,
  UpdateDiscountInput,
  CreateCouponInput,
  CreateTaxCategoryInput,
  CreateTaxRateInput,
  CreateTaxZoneInput,
  SetVariantPriceInput,
];

describe('Pricing DTO classes', () => {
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
