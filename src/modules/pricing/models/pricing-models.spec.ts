import { LazyMetadataStorage } from '@nestjs/graphql/dist/schema-builder/storages/lazy-metadata.storage';
import { TypeMetadataStorage } from '@nestjs/graphql/dist/schema-builder/storages/type-metadata.storage';
import { CurrencyModel } from './currency.model';
import { PriceListModel } from './price-list.model';
import { TaxCategoryModel } from './tax-category.model';
import { TaxZoneModel } from './tax-zone.model';
import { TaxRateModel } from './tax-rate.model';
import { DiscountModel } from './discount.model';
import { CouponModel } from './coupon.model';
import {
  VariantPriceModel,
  CreateCurrencySuccess,
  CreatePriceListSuccess,
  UpdatePriceListSuccess,
  DeletePriceListSuccess,
  CreateDiscountSuccess,
  UpdateDiscountSuccess,
  DeleteDiscountSuccess,
  CreateCouponSuccess,
  DeactivateCouponSuccess,
  SetVariantPriceSuccess,
  RemoveVariantPriceSuccess,
  CreateTaxCategorySuccess,
  CreateTaxZoneSuccess,
  CreateTaxRateSuccess,
} from './pricing-payloads.model';

const MODEL_TYPES: Function[] = [
  CurrencyModel,
  PriceListModel,
  TaxCategoryModel,
  TaxZoneModel,
  TaxRateModel,
  DiscountModel,
  CouponModel,
  VariantPriceModel,
  CreateCurrencySuccess,
  CreatePriceListSuccess,
  UpdatePriceListSuccess,
  DeletePriceListSuccess,
  CreateDiscountSuccess,
  UpdateDiscountSuccess,
  DeleteDiscountSuccess,
  CreateCouponSuccess,
  DeactivateCouponSuccess,
  SetVariantPriceSuccess,
  RemoveVariantPriceSuccess,
  CreateTaxCategorySuccess,
  CreateTaxZoneSuccess,
  CreateTaxRateSuccess,
];

describe('Pricing models', () => {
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
