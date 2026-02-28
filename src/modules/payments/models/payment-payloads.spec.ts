jest.mock('@nestjs/graphql', () => {
  const actual = jest.requireActual('@nestjs/graphql');
  if (!(globalThis as Record<string, unknown>).__payments_resolveTypeFns) {
    (globalThis as Record<string, unknown>).__payments_resolveTypeFns = {};
  }
  if (!(globalThis as Record<string, unknown>).__payments_typesFns) {
    (globalThis as Record<string, unknown>).__payments_typesFns = {};
  }
  return {
    ...actual,
    createUnionType: (config: {
      name: string;
      resolveType: (value: Record<string, unknown>) => unknown;
      types: () => unknown[];
    }) => {
      const fns = (globalThis as Record<string, unknown>).__payments_resolveTypeFns as Record<
        string,
        (value: Record<string, unknown>) => unknown
      >;
      fns[config.name] = config.resolveType;
      const typesFns = (globalThis as Record<string, unknown>).__payments_typesFns as Record<
        string,
        () => unknown[]
      >;
      typesFns[config.name] = config.types;
      return Symbol(config.name);
    },
  };
});

const resolveTypeFns = (() => {
  if (!(globalThis as Record<string, unknown>).__payments_resolveTypeFns) {
    (globalThis as Record<string, unknown>).__payments_resolveTypeFns = {};
  }
  return (globalThis as Record<string, unknown>).__payments_resolveTypeFns as Record<
    string,
    (value: Record<string, unknown>) => unknown
  >;
})();

import './payment-payloads.model';
import { PaymentIntentSuccess, RefundPaymentSuccess } from './payment-payloads.model';
import { GqlNotFoundError, GqlPaymentError } from '../../../common/graphql/shared-payloads.model';

describe('Success classes', () => {
  it('should instantiate all success types', () => {
    expect(new PaymentIntentSuccess()).toBeDefined();
    expect(new RefundPaymentSuccess()).toBeDefined();
  });
});

const typesFns = (() => {
  if (!(globalThis as Record<string, unknown>).__payments_typesFns) {
    (globalThis as Record<string, unknown>).__payments_typesFns = {};
  }
  return (globalThis as Record<string, unknown>).__payments_typesFns as Record<
    string,
    () => unknown[]
  >;
})();

describe('types factory functions', () => {
  it('RefundPaymentPayload types() returns the expected union members', () => {
    const types = typesFns['RefundPaymentPayload'];
    expect(types).toBeDefined();
    const result = types();
    expect(result).toEqual([RefundPaymentSuccess, GqlNotFoundError, GqlPaymentError]);
  });
});

describe('resolveType functions', () => {
  // ── RefundPaymentPayload ────────────────────────────────────

  it('RefundPaymentPayload resolves to RefundPaymentSuccess when refund present', () => {
    const resolveType = resolveTypeFns['RefundPaymentPayload'];
    expect(resolveType({ refund: {} })).toBe(RefundPaymentSuccess);
  });

  it('RefundPaymentPayload resolves to GqlNotFoundError when entity present', () => {
    const resolveType = resolveTypeFns['RefundPaymentPayload'];
    expect(resolveType({ entity: 'Order' })).toBe(GqlNotFoundError);
  });

  it('RefundPaymentPayload resolves to GqlPaymentError for other values', () => {
    const resolveType = resolveTypeFns['RefundPaymentPayload'];
    expect(resolveType({ code: 'PAYMENT_FAILED' })).toBe(GqlPaymentError);
  });
});
