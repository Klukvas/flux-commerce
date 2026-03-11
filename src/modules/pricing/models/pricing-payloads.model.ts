import { ObjectType, Field, ID, Int, createUnionType } from '@nestjs/graphql';
import {
  GqlValidationError,
  GqlNotFoundError,
  GqlCouponError,
} from '../../../common/graphql/shared-payloads.model.js';
import { CurrencyModel } from './currency.model.js';
import { PriceListModel } from './price-list.model.js';
import { DiscountModel } from './discount.model.js';
import { CouponModel } from './coupon.model.js';
import { TaxCategoryModel } from './tax-category.model.js';
import { TaxZoneModel } from './tax-zone.model.js';
import { TaxRateModel } from './tax-rate.model.js';

// ── VariantPrice Model ────────────────────────────────────

@ObjectType()
export class VariantPriceModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  variantId!: string;

  @Field(() => String)
  currencyCode!: string;

  @Field(() => Int)
  amount!: number;

  @Field(() => Int, { nullable: true })
  compareAtAmount?: number | null;

  @Field(() => String, { nullable: true })
  priceListId?: string | null;
}

// ── Currency Payloads ─────────────────────────────────────

@ObjectType()
export class CreateCurrencySuccess {
  @Field(() => CurrencyModel)
  currency!: CurrencyModel;
}

export const CreateCurrencyPayload = createUnionType({
  name: 'CreateCurrencyPayload',
  types: () => [CreateCurrencySuccess, GqlValidationError] as const,
  resolveType(value: { currency?: unknown; fields?: unknown[] }) {
    if ('currency' in value) return CreateCurrencySuccess;
    return GqlValidationError;
  },
});

@ObjectType()
export class UpdateCurrencySuccess {
  @Field(() => CurrencyModel)
  currency!: CurrencyModel;
}

@ObjectType()
export class DeleteCurrencySuccess {
  @Field(() => Boolean)
  success!: boolean;
}

export const UpdateCurrencyPayload = createUnionType({
  name: 'UpdateCurrencyPayload',
  types: () => [UpdateCurrencySuccess, GqlValidationError, GqlNotFoundError] as const,
  resolveType(value: { currency?: unknown; fields?: unknown[]; entity?: string }) {
    if ('currency' in value) return UpdateCurrencySuccess;
    if ('fields' in value) return GqlValidationError;
    return GqlNotFoundError;
  },
});

export const DeleteCurrencyPayload = createUnionType({
  name: 'DeleteCurrencyPayload',
  types: () => [DeleteCurrencySuccess, GqlNotFoundError] as const,
  resolveType(value: { success?: boolean; entity?: string }) {
    if ('success' in value) return DeleteCurrencySuccess;
    return GqlNotFoundError;
  },
});

// ── PriceList Payloads ────────────────────────────────────

@ObjectType()
export class CreatePriceListSuccess {
  @Field(() => PriceListModel)
  priceList!: PriceListModel;
}

@ObjectType()
export class UpdatePriceListSuccess {
  @Field(() => PriceListModel)
  priceList!: PriceListModel;
}

@ObjectType()
export class DeletePriceListSuccess {
  @Field(() => Boolean)
  success!: boolean;
}

export const CreatePriceListPayload = createUnionType({
  name: 'CreatePriceListPayload',
  types: () => [CreatePriceListSuccess, GqlValidationError] as const,
  resolveType(value: { priceList?: unknown; fields?: unknown[] }) {
    if ('priceList' in value) return CreatePriceListSuccess;
    return GqlValidationError;
  },
});

export const UpdatePriceListPayload = createUnionType({
  name: 'UpdatePriceListPayload',
  types: () => [UpdatePriceListSuccess, GqlValidationError, GqlNotFoundError] as const,
  resolveType(value: { priceList?: unknown; fields?: unknown[]; entity?: string }) {
    if ('priceList' in value) return UpdatePriceListSuccess;
    if ('fields' in value) return GqlValidationError;
    return GqlNotFoundError;
  },
});

export const DeletePriceListPayload = createUnionType({
  name: 'DeletePriceListPayload',
  types: () => [DeletePriceListSuccess, GqlNotFoundError] as const,
  resolveType(value: { success?: boolean; entity?: string }) {
    if ('success' in value) return DeletePriceListSuccess;
    return GqlNotFoundError;
  },
});

// ── Discount Payloads ─────────────────────────────────────

@ObjectType()
export class CreateDiscountSuccess {
  @Field(() => DiscountModel)
  discount!: DiscountModel;
}

@ObjectType()
export class UpdateDiscountSuccess {
  @Field(() => DiscountModel)
  discount!: DiscountModel;
}

@ObjectType()
export class DeleteDiscountSuccess {
  @Field(() => Boolean)
  success!: boolean;
}

export const CreateDiscountPayload = createUnionType({
  name: 'CreateDiscountPayload',
  types: () => [CreateDiscountSuccess, GqlValidationError] as const,
  resolveType(value: { discount?: unknown; fields?: unknown[] }) {
    if ('discount' in value) return CreateDiscountSuccess;
    return GqlValidationError;
  },
});

export const UpdateDiscountPayload = createUnionType({
  name: 'UpdateDiscountPayload',
  types: () => [UpdateDiscountSuccess, GqlValidationError, GqlNotFoundError] as const,
  resolveType(value: { discount?: unknown; fields?: unknown[]; entity?: string }) {
    if ('discount' in value) return UpdateDiscountSuccess;
    if ('fields' in value) return GqlValidationError;
    return GqlNotFoundError;
  },
});

export const DeleteDiscountPayload = createUnionType({
  name: 'DeleteDiscountPayload',
  types: () => [DeleteDiscountSuccess, GqlNotFoundError] as const,
  resolveType(value: { success?: boolean; entity?: string }) {
    if ('success' in value) return DeleteDiscountSuccess;
    return GqlNotFoundError;
  },
});

// ── Coupon Payloads ───────────────────────────────────────

@ObjectType()
export class CreateCouponSuccess {
  @Field(() => CouponModel)
  coupon!: CouponModel;
}

@ObjectType()
export class DeactivateCouponSuccess {
  @Field(() => CouponModel)
  coupon!: CouponModel;
}

export const CreateCouponPayload = createUnionType({
  name: 'CreateCouponPayload',
  types: () => [CreateCouponSuccess, GqlValidationError] as const,
  resolveType(value: { coupon?: unknown; fields?: unknown[] }) {
    if ('coupon' in value) return CreateCouponSuccess;
    return GqlValidationError;
  },
});

export const DeactivateCouponPayload = createUnionType({
  name: 'DeactivateCouponPayload',
  types: () => [DeactivateCouponSuccess, GqlNotFoundError, GqlCouponError] as const,
  resolveType(value: { coupon?: unknown; entity?: string; reason?: string }) {
    if ('coupon' in value) return DeactivateCouponSuccess;
    if ('entity' in value) return GqlNotFoundError;
    return GqlCouponError;
  },
});

// ── VariantPrice Payloads ─────────────────────────────────

@ObjectType()
export class SetVariantPriceSuccess {
  @Field(() => VariantPriceModel)
  variantPrice!: VariantPriceModel;
}

@ObjectType()
export class RemoveVariantPriceSuccess {
  @Field(() => Boolean)
  success!: boolean;
}

export const SetVariantPricePayload = createUnionType({
  name: 'SetVariantPricePayload',
  types: () => [SetVariantPriceSuccess, GqlValidationError] as const,
  resolveType(value: { variantPrice?: unknown; fields?: unknown[] }) {
    if ('variantPrice' in value) return SetVariantPriceSuccess;
    return GqlValidationError;
  },
});

export const RemoveVariantPricePayload = createUnionType({
  name: 'RemoveVariantPricePayload',
  types: () => [RemoveVariantPriceSuccess, GqlNotFoundError] as const,
  resolveType(value: { success?: boolean; entity?: string }) {
    if ('success' in value) return RemoveVariantPriceSuccess;
    return GqlNotFoundError;
  },
});

// ── TaxCategory Payloads ──────────────────────────────────

@ObjectType()
export class CreateTaxCategorySuccess {
  @Field(() => TaxCategoryModel)
  taxCategory!: TaxCategoryModel;
}

export const CreateTaxCategoryPayload = createUnionType({
  name: 'CreateTaxCategoryPayload',
  types: () => [CreateTaxCategorySuccess, GqlValidationError] as const,
  resolveType(value: { taxCategory?: unknown; fields?: unknown[] }) {
    if ('taxCategory' in value) return CreateTaxCategorySuccess;
    return GqlValidationError;
  },
});

// ── TaxZone Payloads ──────────────────────────────────────

@ObjectType()
export class CreateTaxZoneSuccess {
  @Field(() => TaxZoneModel)
  taxZone!: TaxZoneModel;
}

export const CreateTaxZonePayload = createUnionType({
  name: 'CreateTaxZonePayload',
  types: () => [CreateTaxZoneSuccess, GqlValidationError] as const,
  resolveType(value: { taxZone?: unknown; fields?: unknown[] }) {
    if ('taxZone' in value) return CreateTaxZoneSuccess;
    return GqlValidationError;
  },
});

// ── TaxRate Payloads ──────────────────────────────────────

@ObjectType()
export class CreateTaxRateSuccess {
  @Field(() => TaxRateModel)
  taxRate!: TaxRateModel;
}

export const CreateTaxRatePayload = createUnionType({
  name: 'CreateTaxRatePayload',
  types: () => [CreateTaxRateSuccess, GqlValidationError] as const,
  resolveType(value: { taxRate?: unknown; fields?: unknown[] }) {
    if ('taxRate' in value) return CreateTaxRateSuccess;
    return GqlValidationError;
  },
});
