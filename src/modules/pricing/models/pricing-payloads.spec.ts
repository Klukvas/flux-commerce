jest.mock('@nestjs/graphql', () => {
  const actual = jest.requireActual('@nestjs/graphql');
  if (!(globalThis as Record<string, unknown>).__pricing_resolveTypeFns) {
    (globalThis as Record<string, unknown>).__pricing_resolveTypeFns = {};
  }
  return {
    ...actual,
    createUnionType: (config: {
      name: string;
      resolveType: (value: Record<string, unknown>) => unknown;
      types: () => unknown[];
    }) => {
      const fns = (globalThis as Record<string, unknown>).__pricing_resolveTypeFns as Record<
        string,
        (value: Record<string, unknown>) => unknown
      >;
      fns[config.name] = config.resolveType;
      return Symbol(config.name);
    },
  };
});

const resolveTypeFns = (() => {
  if (!(globalThis as Record<string, unknown>).__pricing_resolveTypeFns) {
    (globalThis as Record<string, unknown>).__pricing_resolveTypeFns = {};
  }
  return (globalThis as Record<string, unknown>).__pricing_resolveTypeFns as Record<
    string,
    (value: Record<string, unknown>) => unknown
  >;
})();

import './pricing-payloads.model';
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
import {
  GqlValidationError,
  GqlNotFoundError,
  GqlCouponError,
} from '../../../common/graphql/shared-payloads.model';

describe('Success classes', () => {
  it('should instantiate all success types', () => {
    expect(new VariantPriceModel()).toBeDefined();
    expect(new CreateCurrencySuccess()).toBeDefined();
    expect(new CreatePriceListSuccess()).toBeDefined();
    expect(new UpdatePriceListSuccess()).toBeDefined();
    expect(new DeletePriceListSuccess()).toBeDefined();
    expect(new CreateDiscountSuccess()).toBeDefined();
    expect(new UpdateDiscountSuccess()).toBeDefined();
    expect(new DeleteDiscountSuccess()).toBeDefined();
    expect(new CreateCouponSuccess()).toBeDefined();
    expect(new DeactivateCouponSuccess()).toBeDefined();
    expect(new SetVariantPriceSuccess()).toBeDefined();
    expect(new RemoveVariantPriceSuccess()).toBeDefined();
    expect(new CreateTaxCategorySuccess()).toBeDefined();
    expect(new CreateTaxZoneSuccess()).toBeDefined();
    expect(new CreateTaxRateSuccess()).toBeDefined();
  });
});

describe('resolveType functions', () => {
  // ── CreateCurrencyPayload ───────────────────────────────────

  it('CreateCurrencyPayload resolves to CreateCurrencySuccess when currency present', () => {
    const resolveType = resolveTypeFns['CreateCurrencyPayload'];
    expect(resolveType({ currency: {} })).toBe(CreateCurrencySuccess);
  });

  it('CreateCurrencyPayload resolves to GqlValidationError when no currency', () => {
    const resolveType = resolveTypeFns['CreateCurrencyPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  // ── CreatePriceListPayload ──────────────────────────────────

  it('CreatePriceListPayload resolves to CreatePriceListSuccess when priceList present', () => {
    const resolveType = resolveTypeFns['CreatePriceListPayload'];
    expect(resolveType({ priceList: {} })).toBe(CreatePriceListSuccess);
  });

  it('CreatePriceListPayload resolves to GqlValidationError when no priceList', () => {
    const resolveType = resolveTypeFns['CreatePriceListPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  // ── UpdatePriceListPayload ──────────────────────────────────

  it('UpdatePriceListPayload resolves to UpdatePriceListSuccess when priceList present', () => {
    const resolveType = resolveTypeFns['UpdatePriceListPayload'];
    expect(resolveType({ priceList: {} })).toBe(UpdatePriceListSuccess);
  });

  it('UpdatePriceListPayload resolves to GqlValidationError when fields present', () => {
    const resolveType = resolveTypeFns['UpdatePriceListPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  it('UpdatePriceListPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['UpdatePriceListPayload'];
    expect(resolveType({ entity: 'PriceList' })).toBe(GqlNotFoundError);
  });

  // ── DeletePriceListPayload ──────────────────────────────────

  it('DeletePriceListPayload resolves to DeletePriceListSuccess when success present', () => {
    const resolveType = resolveTypeFns['DeletePriceListPayload'];
    expect(resolveType({ success: true })).toBe(DeletePriceListSuccess);
  });

  it('DeletePriceListPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['DeletePriceListPayload'];
    expect(resolveType({ entity: 'PriceList' })).toBe(GqlNotFoundError);
  });

  // ── CreateDiscountPayload ───────────────────────────────────

  it('CreateDiscountPayload resolves to CreateDiscountSuccess when discount present', () => {
    const resolveType = resolveTypeFns['CreateDiscountPayload'];
    expect(resolveType({ discount: {} })).toBe(CreateDiscountSuccess);
  });

  it('CreateDiscountPayload resolves to GqlValidationError when no discount', () => {
    const resolveType = resolveTypeFns['CreateDiscountPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  // ── UpdateDiscountPayload ───────────────────────────────────

  it('UpdateDiscountPayload resolves to UpdateDiscountSuccess when discount present', () => {
    const resolveType = resolveTypeFns['UpdateDiscountPayload'];
    expect(resolveType({ discount: {} })).toBe(UpdateDiscountSuccess);
  });

  it('UpdateDiscountPayload resolves to GqlValidationError when fields present', () => {
    const resolveType = resolveTypeFns['UpdateDiscountPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  it('UpdateDiscountPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['UpdateDiscountPayload'];
    expect(resolveType({ entity: 'Discount' })).toBe(GqlNotFoundError);
  });

  // ── DeleteDiscountPayload ───────────────────────────────────

  it('DeleteDiscountPayload resolves to DeleteDiscountSuccess when success present', () => {
    const resolveType = resolveTypeFns['DeleteDiscountPayload'];
    expect(resolveType({ success: true })).toBe(DeleteDiscountSuccess);
  });

  it('DeleteDiscountPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['DeleteDiscountPayload'];
    expect(resolveType({ entity: 'Discount' })).toBe(GqlNotFoundError);
  });

  // ── CreateCouponPayload ─────────────────────────────────────

  it('CreateCouponPayload resolves to CreateCouponSuccess when coupon present', () => {
    const resolveType = resolveTypeFns['CreateCouponPayload'];
    expect(resolveType({ coupon: {} })).toBe(CreateCouponSuccess);
  });

  it('CreateCouponPayload resolves to GqlValidationError when no coupon', () => {
    const resolveType = resolveTypeFns['CreateCouponPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  // ── DeactivateCouponPayload ─────────────────────────────────

  it('DeactivateCouponPayload resolves to DeactivateCouponSuccess when coupon present', () => {
    const resolveType = resolveTypeFns['DeactivateCouponPayload'];
    expect(resolveType({ coupon: {} })).toBe(DeactivateCouponSuccess);
  });

  it('DeactivateCouponPayload resolves to GqlNotFoundError when entity present', () => {
    const resolveType = resolveTypeFns['DeactivateCouponPayload'];
    expect(resolveType({ entity: 'Coupon' })).toBe(GqlNotFoundError);
  });

  it('DeactivateCouponPayload resolves to GqlCouponError for other values', () => {
    const resolveType = resolveTypeFns['DeactivateCouponPayload'];
    expect(resolveType({ reason: 'EXPIRED' })).toBe(GqlCouponError);
  });

  // ── SetVariantPricePayload ──────────────────────────────────

  it('SetVariantPricePayload resolves to SetVariantPriceSuccess when variantPrice present', () => {
    const resolveType = resolveTypeFns['SetVariantPricePayload'];
    expect(resolveType({ variantPrice: {} })).toBe(SetVariantPriceSuccess);
  });

  it('SetVariantPricePayload resolves to GqlValidationError when no variantPrice', () => {
    const resolveType = resolveTypeFns['SetVariantPricePayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  // ── RemoveVariantPricePayload ───────────────────────────────

  it('RemoveVariantPricePayload resolves to RemoveVariantPriceSuccess when success present', () => {
    const resolveType = resolveTypeFns['RemoveVariantPricePayload'];
    expect(resolveType({ success: true })).toBe(RemoveVariantPriceSuccess);
  });

  it('RemoveVariantPricePayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['RemoveVariantPricePayload'];
    expect(resolveType({ entity: 'VariantPrice' })).toBe(GqlNotFoundError);
  });

  // ── CreateTaxCategoryPayload ────────────────────────────────

  it('CreateTaxCategoryPayload resolves to CreateTaxCategorySuccess when taxCategory present', () => {
    const resolveType = resolveTypeFns['CreateTaxCategoryPayload'];
    expect(resolveType({ taxCategory: {} })).toBe(CreateTaxCategorySuccess);
  });

  it('CreateTaxCategoryPayload resolves to GqlValidationError when no taxCategory', () => {
    const resolveType = resolveTypeFns['CreateTaxCategoryPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  // ── CreateTaxZonePayload ────────────────────────────────────

  it('CreateTaxZonePayload resolves to CreateTaxZoneSuccess when taxZone present', () => {
    const resolveType = resolveTypeFns['CreateTaxZonePayload'];
    expect(resolveType({ taxZone: {} })).toBe(CreateTaxZoneSuccess);
  });

  it('CreateTaxZonePayload resolves to GqlValidationError when no taxZone', () => {
    const resolveType = resolveTypeFns['CreateTaxZonePayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  // ── CreateTaxRatePayload ────────────────────────────────────

  it('CreateTaxRatePayload resolves to CreateTaxRateSuccess when taxRate present', () => {
    const resolveType = resolveTypeFns['CreateTaxRatePayload'];
    expect(resolveType({ taxRate: {} })).toBe(CreateTaxRateSuccess);
  });

  it('CreateTaxRatePayload resolves to GqlValidationError when no taxRate', () => {
    const resolveType = resolveTypeFns['CreateTaxRatePayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });
});
