jest.mock('@nestjs/graphql', () => {
  const actual = jest.requireActual('@nestjs/graphql');
  if (!(globalThis as Record<string, unknown>).__cartResolveTypeFns) {
    (globalThis as Record<string, unknown>).__cartResolveTypeFns = {};
  }
  return {
    ...actual,
    createUnionType: (config: {
      name: string;
      resolveType: (value: Record<string, unknown>) => unknown;
      types: () => unknown[];
    }) => {
      const fns = (globalThis as Record<string, unknown>).__cartResolveTypeFns as Record<
        string,
        (value: Record<string, unknown>) => unknown
      >;
      fns[config.name] = config.resolveType;
      return Symbol(config.name);
    },
  };
});

const resolveTypeFns = (() => {
  if (!(globalThis as Record<string, unknown>).__cartResolveTypeFns) {
    (globalThis as Record<string, unknown>).__cartResolveTypeFns = {};
  }
  return (globalThis as Record<string, unknown>).__cartResolveTypeFns as Record<
    string,
    (value: Record<string, unknown>) => unknown
  >;
})();

import './cart-payloads.model';
import {
  CreateCartSuccess,
  AddToCartSuccess,
  UpdateCartItemSuccess,
  RemoveCartItemSuccess,
  ApplyCouponSuccess,
  RemoveCouponSuccess,
  ClearCartSuccess,
} from './cart-payloads.model';
import {
  GqlValidationError,
  GqlNotFoundError,
  GqlCouponError,
  GqlInsufficientStockError,
} from '../../../common/graphql/shared-payloads.model';

describe('Success classes', () => {
  it('should instantiate all success types', () => {
    expect(new CreateCartSuccess()).toBeDefined();
    expect(new AddToCartSuccess()).toBeDefined();
    expect(new UpdateCartItemSuccess()).toBeDefined();
    expect(new RemoveCartItemSuccess()).toBeDefined();
    expect(new ApplyCouponSuccess()).toBeDefined();
    expect(new RemoveCouponSuccess()).toBeDefined();
    expect(new ClearCartSuccess()).toBeDefined();
  });
});

describe('resolveType functions', () => {
  // ── CreateCartPayload ───────────────────────────────────────

  it('CreateCartPayload resolves to CreateCartSuccess when cart present', () => {
    const resolveType = resolveTypeFns['CreateCartPayload'];
    expect(resolveType({ cart: {} })).toBe(CreateCartSuccess);
  });

  it('CreateCartPayload resolves to GqlValidationError for other values', () => {
    const resolveType = resolveTypeFns['CreateCartPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  // ── AddToCartPayload ────────────────────────────────────────

  it('AddToCartPayload resolves to AddToCartSuccess when cart present', () => {
    const resolveType = resolveTypeFns['AddToCartPayload'];
    expect(resolveType({ cart: {} })).toBe(AddToCartSuccess);
  });

  it('AddToCartPayload resolves to GqlInsufficientStockError when variantId present', () => {
    const resolveType = resolveTypeFns['AddToCartPayload'];
    expect(resolveType({ variantId: 'v1' })).toBe(GqlInsufficientStockError);
  });

  it('AddToCartPayload resolves to GqlValidationError when fields present', () => {
    const resolveType = resolveTypeFns['AddToCartPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  it('AddToCartPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['AddToCartPayload'];
    expect(resolveType({ entity: 'Cart' })).toBe(GqlNotFoundError);
  });

  // ── UpdateCartItemPayload ───────────────────────────────────

  it('UpdateCartItemPayload resolves to UpdateCartItemSuccess when cart present', () => {
    const resolveType = resolveTypeFns['UpdateCartItemPayload'];
    expect(resolveType({ cart: {} })).toBe(UpdateCartItemSuccess);
  });

  it('UpdateCartItemPayload resolves to GqlInsufficientStockError when variantId present', () => {
    const resolveType = resolveTypeFns['UpdateCartItemPayload'];
    expect(resolveType({ variantId: 'v1' })).toBe(GqlInsufficientStockError);
  });

  it('UpdateCartItemPayload resolves to GqlValidationError when fields present', () => {
    const resolveType = resolveTypeFns['UpdateCartItemPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  it('UpdateCartItemPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['UpdateCartItemPayload'];
    expect(resolveType({ entity: 'CartItem' })).toBe(GqlNotFoundError);
  });

  // ── RemoveCartItemPayload ───────────────────────────────────

  it('RemoveCartItemPayload resolves to RemoveCartItemSuccess when cart present', () => {
    const resolveType = resolveTypeFns['RemoveCartItemPayload'];
    expect(resolveType({ cart: {} })).toBe(RemoveCartItemSuccess);
  });

  it('RemoveCartItemPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['RemoveCartItemPayload'];
    expect(resolveType({ entity: 'CartItem' })).toBe(GqlNotFoundError);
  });

  // ── ApplyCouponPayload ──────────────────────────────────────

  it('ApplyCouponPayload resolves to ApplyCouponSuccess when cart present', () => {
    const resolveType = resolveTypeFns['ApplyCouponPayload'];
    expect(resolveType({ cart: {} })).toBe(ApplyCouponSuccess);
  });

  it('ApplyCouponPayload resolves to GqlCouponError when reason present', () => {
    const resolveType = resolveTypeFns['ApplyCouponPayload'];
    expect(resolveType({ reason: 'EXPIRED' })).toBe(GqlCouponError);
  });

  it('ApplyCouponPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['ApplyCouponPayload'];
    expect(resolveType({ entity: 'Coupon' })).toBe(GqlNotFoundError);
  });

  // ── RemoveCouponPayload ─────────────────────────────────────

  it('RemoveCouponPayload resolves to RemoveCouponSuccess when cart present', () => {
    const resolveType = resolveTypeFns['RemoveCouponPayload'];
    expect(resolveType({ cart: {} })).toBe(RemoveCouponSuccess);
  });

  it('RemoveCouponPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['RemoveCouponPayload'];
    expect(resolveType({ entity: 'Coupon' })).toBe(GqlNotFoundError);
  });

  // ── ClearCartPayload ────────────────────────────────────────

  it('ClearCartPayload resolves to ClearCartSuccess when success present', () => {
    const resolveType = resolveTypeFns['ClearCartPayload'];
    expect(resolveType({ success: true })).toBe(ClearCartSuccess);
  });

  it('ClearCartPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['ClearCartPayload'];
    expect(resolveType({ entity: 'Cart' })).toBe(GqlNotFoundError);
  });
});
