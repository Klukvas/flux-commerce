jest.mock('@nestjs/graphql', () => {
  const actual = jest.requireActual('@nestjs/graphql');
  if (!(globalThis as Record<string, unknown>).__shipping_resolveTypeFns) {
    (globalThis as Record<string, unknown>).__shipping_resolveTypeFns = {};
  }
  return {
    ...actual,
    createUnionType: (config: {
      name: string;
      resolveType: (value: Record<string, unknown>) => unknown;
      types: () => unknown[];
    }) => {
      const fns = (globalThis as Record<string, unknown>).__shipping_resolveTypeFns as Record<
        string,
        (value: Record<string, unknown>) => unknown
      >;
      fns[config.name] = config.resolveType;
      return Symbol(config.name);
    },
  };
});

const resolveTypeFns = (() => {
  if (!(globalThis as Record<string, unknown>).__shipping_resolveTypeFns) {
    (globalThis as Record<string, unknown>).__shipping_resolveTypeFns = {};
  }
  return (globalThis as Record<string, unknown>).__shipping_resolveTypeFns as Record<
    string,
    (value: Record<string, unknown>) => unknown
  >;
})();

import './shipping-payloads.model';
import {
  CreateShippingZoneSuccess,
  CreateShippingMethodSuccess,
  CreateShippingRateSuccess,
  CreateFulfillmentSuccess,
  UpdateFulfillmentStatusSuccess,
} from './shipping-payloads.model';
import {
  GqlValidationError,
  GqlNotFoundError,
} from '../../../common/graphql/shared-payloads.model';

describe('Success classes', () => {
  it('should instantiate all success types', () => {
    expect(new CreateShippingZoneSuccess()).toBeDefined();
    expect(new CreateShippingMethodSuccess()).toBeDefined();
    expect(new CreateShippingRateSuccess()).toBeDefined();
    expect(new CreateFulfillmentSuccess()).toBeDefined();
    expect(new UpdateFulfillmentStatusSuccess()).toBeDefined();
  });
});

describe('resolveType functions', () => {
  // ── CreateShippingZonePayload ───────────────────────────────

  it('CreateShippingZonePayload resolves to CreateShippingZoneSuccess when shippingZone present', () => {
    const resolveType = resolveTypeFns['CreateShippingZonePayload'];
    expect(resolveType({ shippingZone: {} })).toBe(CreateShippingZoneSuccess);
  });

  it('CreateShippingZonePayload resolves to GqlValidationError when no shippingZone', () => {
    const resolveType = resolveTypeFns['CreateShippingZonePayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  // ── CreateShippingMethodPayload ─────────────────────────────

  it('CreateShippingMethodPayload resolves to CreateShippingMethodSuccess when shippingMethod present', () => {
    const resolveType = resolveTypeFns['CreateShippingMethodPayload'];
    expect(resolveType({ shippingMethod: {} })).toBe(CreateShippingMethodSuccess);
  });

  it('CreateShippingMethodPayload resolves to GqlValidationError when no shippingMethod', () => {
    const resolveType = resolveTypeFns['CreateShippingMethodPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  // ── CreateShippingRatePayload ───────────────────────────────

  it('CreateShippingRatePayload resolves to CreateShippingRateSuccess when shippingRate present', () => {
    const resolveType = resolveTypeFns['CreateShippingRatePayload'];
    expect(resolveType({ shippingRate: {} })).toBe(CreateShippingRateSuccess);
  });

  it('CreateShippingRatePayload resolves to GqlValidationError when no shippingRate', () => {
    const resolveType = resolveTypeFns['CreateShippingRatePayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  // ── CreateFulfillmentPayload ────────────────────────────────

  it('CreateFulfillmentPayload resolves to CreateFulfillmentSuccess when fulfillment present', () => {
    const resolveType = resolveTypeFns['CreateFulfillmentPayload'];
    expect(resolveType({ fulfillment: {} })).toBe(CreateFulfillmentSuccess);
  });

  it('CreateFulfillmentPayload resolves to GqlValidationError when fields present', () => {
    const resolveType = resolveTypeFns['CreateFulfillmentPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  it('CreateFulfillmentPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['CreateFulfillmentPayload'];
    expect(resolveType({ entity: 'Order' })).toBe(GqlNotFoundError);
  });

  // ── UpdateFulfillmentStatusPayload ──────────────────────────

  it('UpdateFulfillmentStatusPayload resolves to UpdateFulfillmentStatusSuccess when fulfillment present', () => {
    const resolveType = resolveTypeFns['UpdateFulfillmentStatusPayload'];
    expect(resolveType({ fulfillment: {} })).toBe(UpdateFulfillmentStatusSuccess);
  });

  it('UpdateFulfillmentStatusPayload resolves to GqlNotFoundError when no fulfillment', () => {
    const resolveType = resolveTypeFns['UpdateFulfillmentStatusPayload'];
    expect(resolveType({ entity: 'Fulfillment' })).toBe(GqlNotFoundError);
  });
});
