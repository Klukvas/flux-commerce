jest.mock('@nestjs/graphql', () => {
  const actual = jest.requireActual('@nestjs/graphql');
  if (!(globalThis as Record<string, unknown>).__orders_resolveTypeFns) {
    (globalThis as Record<string, unknown>).__orders_resolveTypeFns = {};
  }
  return {
    ...actual,
    createUnionType: (config: {
      name: string;
      resolveType: (value: Record<string, unknown>) => unknown;
      types: () => unknown[];
    }) => {
      const fns = (globalThis as Record<string, unknown>).__orders_resolveTypeFns as Record<
        string,
        (value: Record<string, unknown>) => unknown
      >;
      fns[config.name] = config.resolveType;
      return Symbol(config.name);
    },
  };
});

const resolveTypeFns = (() => {
  if (!(globalThis as Record<string, unknown>).__orders_resolveTypeFns) {
    (globalThis as Record<string, unknown>).__orders_resolveTypeFns = {};
  }
  return (globalThis as Record<string, unknown>).__orders_resolveTypeFns as Record<
    string,
    (value: Record<string, unknown>) => unknown
  >;
})();

import './order-payloads.model';
import { OrderSuccess, CancelOrderSuccess } from './order-payloads.model';
import {
  GqlValidationError,
  GqlNotFoundError,
  GqlOrderStateError,
  GqlPaymentError,
} from '../../../common/graphql/shared-payloads.model';

describe('Success classes', () => {
  it('should instantiate all success types', () => {
    expect(new OrderSuccess()).toBeDefined();
    expect(new CancelOrderSuccess()).toBeDefined();
  });
});

describe('resolveType functions', () => {
  // ── CancelOrderPayload ──────────────────────────────────────

  it('CancelOrderPayload resolves to CancelOrderSuccess when order present', () => {
    const resolveType = resolveTypeFns['CancelOrderPayload'];
    expect(resolveType({ order: {} })).toBe(CancelOrderSuccess);
  });

  it('CancelOrderPayload resolves to GqlOrderStateError when currentStatus present', () => {
    const resolveType = resolveTypeFns['CancelOrderPayload'];
    expect(resolveType({ currentStatus: 'FULFILLED' })).toBe(GqlOrderStateError);
  });

  it('CancelOrderPayload resolves to GqlValidationError when fields present', () => {
    const resolveType = resolveTypeFns['CancelOrderPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  it('CancelOrderPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['CancelOrderPayload'];
    expect(resolveType({ entity: 'Order' })).toBe(GqlNotFoundError);
  });

  // ── FulfillOrderPayload ─────────────────────────────────────

  it('FulfillOrderPayload resolves to OrderSuccess when order present', () => {
    const resolveType = resolveTypeFns['FulfillOrderPayload'];
    expect(resolveType({ order: {} })).toBe(OrderSuccess);
  });

  it('FulfillOrderPayload resolves to GqlValidationError when fields present', () => {
    const resolveType = resolveTypeFns['FulfillOrderPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  it('FulfillOrderPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['FulfillOrderPayload'];
    expect(resolveType({ entity: 'Order' })).toBe(GqlNotFoundError);
  });

  // ── RefundOrderPayload ──────────────────────────────────────

  it('RefundOrderPayload resolves to OrderSuccess when order present', () => {
    const resolveType = resolveTypeFns['RefundOrderPayload'];
    expect(resolveType({ order: {} })).toBe(OrderSuccess);
  });

  it('RefundOrderPayload resolves to GqlNotFoundError when entity present', () => {
    const resolveType = resolveTypeFns['RefundOrderPayload'];
    expect(resolveType({ entity: 'Order' })).toBe(GqlNotFoundError);
  });

  it('RefundOrderPayload resolves to GqlPaymentError for other values', () => {
    const resolveType = resolveTypeFns['RefundOrderPayload'];
    expect(resolveType({ code: 'PAYMENT_FAILED' })).toBe(GqlPaymentError);
  });
});
