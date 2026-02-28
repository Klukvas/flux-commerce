jest.mock('@nestjs/graphql', () => {
  const actual = jest.requireActual('@nestjs/graphql');
  if (!(globalThis as Record<string, unknown>).__inventory_resolveTypeFns) {
    (globalThis as Record<string, unknown>).__inventory_resolveTypeFns = {};
  }
  return {
    ...actual,
    createUnionType: (config: {
      name: string;
      resolveType: (value: Record<string, unknown>) => unknown;
      types: () => unknown[];
    }) => {
      const fns = (globalThis as Record<string, unknown>).__inventory_resolveTypeFns as Record<
        string,
        (value: Record<string, unknown>) => unknown
      >;
      fns[config.name] = config.resolveType;
      return Symbol(config.name);
    },
  };
});

const resolveTypeFns = (() => {
  if (!(globalThis as Record<string, unknown>).__inventory_resolveTypeFns) {
    (globalThis as Record<string, unknown>).__inventory_resolveTypeFns = {};
  }
  return (globalThis as Record<string, unknown>).__inventory_resolveTypeFns as Record<
    string,
    (value: Record<string, unknown>) => unknown
  >;
})();

import './inventory-payloads.model';
import {
  CreateWarehouseSuccess,
  UpdateWarehouseSuccess,
  AdjustStockSuccess,
  ReserveStockSuccess,
  ReleaseReservationSuccess,
} from './inventory-payloads.model';
import {
  GqlValidationError,
  GqlNotFoundError,
  GqlInsufficientStockError,
} from '../../../common/graphql/shared-payloads.model';

describe('Success classes', () => {
  it('should instantiate all success types', () => {
    expect(new CreateWarehouseSuccess()).toBeDefined();
    expect(new UpdateWarehouseSuccess()).toBeDefined();
    expect(new AdjustStockSuccess()).toBeDefined();
    expect(new ReserveStockSuccess()).toBeDefined();
    expect(new ReleaseReservationSuccess()).toBeDefined();
  });
});

describe('resolveType functions', () => {
  // ── CreateWarehousePayload ──────────────────────────────────

  it('CreateWarehousePayload resolves to CreateWarehouseSuccess when warehouse present', () => {
    const resolveType = resolveTypeFns['CreateWarehousePayload'];
    expect(resolveType({ warehouse: {} })).toBe(CreateWarehouseSuccess);
  });

  it('CreateWarehousePayload resolves to GqlValidationError when no warehouse', () => {
    const resolveType = resolveTypeFns['CreateWarehousePayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  // ── UpdateWarehousePayload ──────────────────────────────────

  it('UpdateWarehousePayload resolves to UpdateWarehouseSuccess when warehouse present', () => {
    const resolveType = resolveTypeFns['UpdateWarehousePayload'];
    expect(resolveType({ warehouse: {} })).toBe(UpdateWarehouseSuccess);
  });

  it('UpdateWarehousePayload resolves to GqlValidationError when fields present', () => {
    const resolveType = resolveTypeFns['UpdateWarehousePayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  it('UpdateWarehousePayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['UpdateWarehousePayload'];
    expect(resolveType({ entity: 'Warehouse' })).toBe(GqlNotFoundError);
  });

  // ── AdjustStockPayload ─────────────────────────────────────

  it('AdjustStockPayload resolves to AdjustStockSuccess when stockLevel present', () => {
    const resolveType = resolveTypeFns['AdjustStockPayload'];
    expect(resolveType({ stockLevel: {} })).toBe(AdjustStockSuccess);
  });

  it('AdjustStockPayload resolves to GqlValidationError when fields present', () => {
    const resolveType = resolveTypeFns['AdjustStockPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  it('AdjustStockPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['AdjustStockPayload'];
    expect(resolveType({ entity: 'StockLevel' })).toBe(GqlNotFoundError);
  });

  // ── ReserveStockPayload ────────────────────────────────────

  it('ReserveStockPayload resolves to ReserveStockSuccess when reservation present', () => {
    const resolveType = resolveTypeFns['ReserveStockPayload'];
    expect(resolveType({ reservation: {} })).toBe(ReserveStockSuccess);
  });

  it('ReserveStockPayload resolves to GqlValidationError when fields present', () => {
    const resolveType = resolveTypeFns['ReserveStockPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  it('ReserveStockPayload resolves to GqlInsufficientStockError when variantId present', () => {
    const resolveType = resolveTypeFns['ReserveStockPayload'];
    expect(resolveType({ variantId: 'v1' })).toBe(GqlInsufficientStockError);
  });

  it('ReserveStockPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['ReserveStockPayload'];
    expect(resolveType({ entity: 'StockLevel' })).toBe(GqlNotFoundError);
  });

  // ── ReleaseReservationPayload ──────────────────────────────

  it('ReleaseReservationPayload resolves to ReleaseReservationSuccess when reservation present', () => {
    const resolveType = resolveTypeFns['ReleaseReservationPayload'];
    expect(resolveType({ reservation: {} })).toBe(ReleaseReservationSuccess);
  });

  it('ReleaseReservationPayload resolves to GqlValidationError when fields present', () => {
    const resolveType = resolveTypeFns['ReleaseReservationPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  it('ReleaseReservationPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['ReleaseReservationPayload'];
    expect(resolveType({ entity: 'Reservation' })).toBe(GqlNotFoundError);
  });
});
