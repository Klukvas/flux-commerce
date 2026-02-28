jest.mock('@nestjs/graphql', () => {
  const actual = jest.requireActual('@nestjs/graphql');
  if (!(globalThis as Record<string, unknown>).__checkoutResolveTypeFns) {
    (globalThis as Record<string, unknown>).__checkoutResolveTypeFns = {};
  }
  return {
    ...actual,
    createUnionType: (config: {
      name: string;
      resolveType: (value: Record<string, unknown>) => unknown;
      types: () => unknown[];
    }) => {
      const fns = (globalThis as Record<string, unknown>).__checkoutResolveTypeFns as Record<
        string,
        (value: Record<string, unknown>) => unknown
      >;
      fns[config.name] = config.resolveType;
      return Symbol(config.name);
    },
  };
});

const resolveTypeFns = (() => {
  if (!(globalThis as Record<string, unknown>).__checkoutResolveTypeFns) {
    (globalThis as Record<string, unknown>).__checkoutResolveTypeFns = {};
  }
  return (globalThis as Record<string, unknown>).__checkoutResolveTypeFns as Record<
    string,
    (value: Record<string, unknown>) => unknown
  >;
})();

import './checkout-payloads.model';
import {
  CreateCheckoutSuccess,
  CheckoutStepSuccess,
  FinalizeCheckoutSuccess,
} from './checkout-payloads.model';
import {
  GqlValidationError,
  GqlNotFoundError,
  GqlCheckoutError,
  GqlInsufficientStockError,
} from '../../../common/graphql/shared-payloads.model';

describe('Success classes', () => {
  it('should instantiate all success types', () => {
    expect(new CreateCheckoutSuccess()).toBeDefined();
    expect(new CheckoutStepSuccess()).toBeDefined();
    expect(new FinalizeCheckoutSuccess()).toBeDefined();
  });
});

describe('resolveType functions', () => {
  // ── CreateCheckoutPayload ───────────────────────────────────

  it('CreateCheckoutPayload resolves to CreateCheckoutSuccess when checkout present', () => {
    const resolveType = resolveTypeFns['CreateCheckoutPayload'];
    expect(resolveType({ checkout: {} })).toBe(CreateCheckoutSuccess);
  });

  it('CreateCheckoutPayload resolves to GqlValidationError when fields present', () => {
    const resolveType = resolveTypeFns['CreateCheckoutPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  it('CreateCheckoutPayload resolves to GqlCheckoutError for other values', () => {
    const resolveType = resolveTypeFns['CreateCheckoutPayload'];
    expect(resolveType({ reason: 'CART_EMPTY' })).toBe(GqlCheckoutError);
  });

  // ── CheckoutStepPayload ─────────────────────────────────────

  it('CheckoutStepPayload resolves to CheckoutStepSuccess when checkout present', () => {
    const resolveType = resolveTypeFns['CheckoutStepPayload'];
    expect(resolveType({ checkout: {} })).toBe(CheckoutStepSuccess);
  });

  it('CheckoutStepPayload resolves to GqlValidationError when fields present', () => {
    const resolveType = resolveTypeFns['CheckoutStepPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  it('CheckoutStepPayload resolves to GqlNotFoundError when entity present', () => {
    const resolveType = resolveTypeFns['CheckoutStepPayload'];
    expect(resolveType({ entity: 'Checkout' })).toBe(GqlNotFoundError);
  });

  it('CheckoutStepPayload resolves to GqlCheckoutError for other values', () => {
    const resolveType = resolveTypeFns['CheckoutStepPayload'];
    expect(resolveType({ reason: 'INCOMPLETE_STEPS' })).toBe(GqlCheckoutError);
  });

  // ── FinalizeCheckoutPayload ─────────────────────────────────

  it('FinalizeCheckoutPayload resolves to FinalizeCheckoutSuccess when order present', () => {
    const resolveType = resolveTypeFns['FinalizeCheckoutPayload'];
    expect(resolveType({ order: {} })).toBe(FinalizeCheckoutSuccess);
  });

  it('FinalizeCheckoutPayload resolves to GqlInsufficientStockError when variantId present', () => {
    const resolveType = resolveTypeFns['FinalizeCheckoutPayload'];
    expect(resolveType({ variantId: 'v1' })).toBe(GqlInsufficientStockError);
  });

  it('FinalizeCheckoutPayload resolves to GqlNotFoundError when entity present', () => {
    const resolveType = resolveTypeFns['FinalizeCheckoutPayload'];
    expect(resolveType({ entity: 'Checkout' })).toBe(GqlNotFoundError);
  });

  it('FinalizeCheckoutPayload resolves to GqlCheckoutError for other values', () => {
    const resolveType = resolveTypeFns['FinalizeCheckoutPayload'];
    expect(resolveType({ reason: 'PAYMENT_FAILED' })).toBe(GqlCheckoutError);
  });
});
