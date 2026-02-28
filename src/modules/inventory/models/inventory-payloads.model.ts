import { ObjectType, Field, createUnionType } from '@nestjs/graphql';
import {
  GqlValidationError,
  GqlNotFoundError,
  GqlInsufficientStockError,
} from '../../../common/graphql/shared-payloads.model.js';
import { WarehouseModel } from './warehouse.model.js';
import { StockLevelModel } from './stock-level.model.js';
import { InventoryReservationModel } from './inventory-reservation.model.js';

// ── Warehouse Payloads ────────────────────────────────────

@ObjectType()
export class CreateWarehouseSuccess {
  @Field(() => WarehouseModel)
  warehouse!: WarehouseModel;
}

@ObjectType()
export class UpdateWarehouseSuccess {
  @Field(() => WarehouseModel)
  warehouse!: WarehouseModel;
}

export const CreateWarehousePayload = createUnionType({
  name: 'CreateWarehousePayload',
  types: () => [CreateWarehouseSuccess, GqlValidationError] as const,
  resolveType(value: { warehouse?: unknown; fields?: unknown[] }) {
    if ('warehouse' in value) return CreateWarehouseSuccess;
    return GqlValidationError;
  },
});

export const UpdateWarehousePayload = createUnionType({
  name: 'UpdateWarehousePayload',
  types: () => [UpdateWarehouseSuccess, GqlValidationError, GqlNotFoundError] as const,
  resolveType(value: { warehouse?: unknown; fields?: unknown[]; entity?: string }) {
    if ('warehouse' in value) return UpdateWarehouseSuccess;
    if ('fields' in value) return GqlValidationError;
    return GqlNotFoundError;
  },
});

// ── Stock Payloads ────────────────────────────────────────

@ObjectType()
export class AdjustStockSuccess {
  @Field(() => StockLevelModel)
  stockLevel!: StockLevelModel;
}

export const AdjustStockPayload = createUnionType({
  name: 'AdjustStockPayload',
  types: () => [AdjustStockSuccess, GqlValidationError, GqlNotFoundError] as const,
  resolveType(value: { stockLevel?: unknown; fields?: unknown[]; entity?: string }) {
    if ('stockLevel' in value) return AdjustStockSuccess;
    if ('fields' in value) return GqlValidationError;
    return GqlNotFoundError;
  },
});

// ── Reservation Payloads ──────────────────────────────────

@ObjectType()
export class ReserveStockSuccess {
  @Field(() => InventoryReservationModel)
  reservation!: InventoryReservationModel;
}

export const ReserveStockPayload = createUnionType({
  name: 'ReserveStockPayload',
  types: () =>
    [ReserveStockSuccess, GqlValidationError, GqlNotFoundError, GqlInsufficientStockError] as const,
  resolveType(value: {
    reservation?: unknown;
    fields?: unknown[];
    entity?: string;
    variantId?: string;
  }) {
    if ('reservation' in value) return ReserveStockSuccess;
    if ('fields' in value) return GqlValidationError;
    if ('variantId' in value) return GqlInsufficientStockError;
    return GqlNotFoundError;
  },
});

@ObjectType()
export class ReleaseReservationSuccess {
  @Field(() => InventoryReservationModel)
  reservation!: InventoryReservationModel;
}

export const ReleaseReservationPayload = createUnionType({
  name: 'ReleaseReservationPayload',
  types: () => [ReleaseReservationSuccess, GqlValidationError, GqlNotFoundError] as const,
  resolveType(value: { reservation?: unknown; fields?: unknown[]; entity?: string }) {
    if ('reservation' in value) return ReleaseReservationSuccess;
    if ('fields' in value) return GqlValidationError;
    return GqlNotFoundError;
  },
});
