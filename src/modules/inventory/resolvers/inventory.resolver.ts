import { Resolver, Query, Mutation, Args, Int } from '@nestjs/graphql';
import { Roles } from '../../../common/decorators/roles.decorator.js';
import { InsufficientStockError } from '../../../common/errors/insufficient-stock.error.js';
import type { InventoryReservationModel } from '../models/inventory-reservation.model.js';
import { WarehouseModel } from '../models/warehouse.model.js';
import { InventoryItemModel } from '../models/inventory-item.model.js';
import { StockLevelModel } from '../models/stock-level.model.js';
import { InventoryMovementModel } from '../models/inventory-movement.model.js';
import { VariantSearchResultModel } from '../models/variant-search-result.model.js';
import {
  CreateWarehousePayload,
  UpdateWarehousePayload,
  AdjustStockPayload,
  ReserveStockPayload,
  ReleaseReservationPayload,
} from '../models/inventory-payloads.model.js';
import { CreateWarehouseInput, createWarehouseSchema } from '../dto/create-warehouse.input.js';
import { UpdateWarehouseInput, updateWarehouseSchema } from '../dto/update-warehouse.input.js';
import { AdjustStockInput, adjustStockSchema } from '../dto/adjust-stock.input.js';
import { ReserveStockInput, reserveStockSchema } from '../dto/reserve-stock.input.js';
import { WarehousesService, WarehouseError } from '../services/warehouses.service.js';
import { InventoryService, InventoryError } from '../services/inventory.service.js';

@Resolver()
export class InventoryResolver {
  constructor(
    private readonly warehousesService: WarehousesService,
    private readonly inventoryService: InventoryService,
  ) {}

  // ── Queries ───────────────────────────────────────────────

  @Roles('admin', 'superadmin')
  @Query(() => [WarehouseModel])
  async warehouses(): Promise<WarehouseModel[]> {
    return this.warehousesService.findAll() as Promise<WarehouseModel[]>;
  }

  @Roles('admin', 'superadmin')
  @Query(() => [VariantSearchResultModel])
  async searchVariants(
    @Args('query') query: string,
    @Args('limit', { type: () => Int, nullable: true, defaultValue: 20 }) limit?: number,
  ): Promise<VariantSearchResultModel[]> {
    const results = await this.inventoryService.searchVariants(query, limit ?? 20);
    return results.map((v) => ({
      id: v.id,
      sku: v.sku,
      name: v.name,
      productName: v.product.name,
      productId: v.productId,
    }));
  }

  @Roles('admin', 'superadmin')
  @Query(() => InventoryItemModel, { nullable: true })
  async inventoryItem(@Args('variantId') variantId: string): Promise<InventoryItemModel | null> {
    return this.inventoryService.getInventoryItem(variantId) as Promise<InventoryItemModel | null>;
  }

  @Roles('admin', 'superadmin')
  @Query(() => StockLevelModel, { nullable: true })
  async stockLevel(
    @Args('variantId') variantId: string,
    @Args('warehouseId') warehouseId: string,
  ): Promise<StockLevelModel | null> {
    return this.inventoryService.getStockLevel(
      variantId,
      warehouseId,
    ) as Promise<StockLevelModel | null>;
  }

  @Roles('admin', 'superadmin')
  @Query(() => [InventoryMovementModel])
  async inventoryMovements(
    @Args('stockLevelId') stockLevelId: string,
    @Args('limit', { type: () => Int, nullable: true }) limit?: number,
  ): Promise<InventoryMovementModel[]> {
    return this.inventoryService.getMovements(stockLevelId, limit) as Promise<
      InventoryMovementModel[]
    >;
  }

  // ── Mutations ─────────────────────────────────────────────

  @Roles('admin', 'superadmin')
  @Mutation(() => CreateWarehousePayload)
  async createWarehouse(
    @Args('input') input: CreateWarehouseInput,
  ): Promise<typeof CreateWarehousePayload> {
    const validation = createWarehouseSchema.safeParse(input);
    if (!validation.success) {
      return {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        fields: validation.error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      };
    }

    try {
      const warehouse = await this.warehousesService.create(validation.data);
      return { warehouse };
    } catch (error) {
      if (error instanceof WarehouseError) {
        return {
          message: error.message,
          code: 'VALIDATION_ERROR',
          fields: [{ field: 'code', message: error.message }],
        };
      }
      throw error;
    }
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => UpdateWarehousePayload)
  async updateWarehouse(
    @Args('id') id: string,
    @Args('input') input: UpdateWarehouseInput,
  ): Promise<typeof UpdateWarehousePayload> {
    const validation = updateWarehouseSchema.safeParse(input);
    if (!validation.success) {
      return {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        fields: validation.error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      };
    }

    const result = await this.warehousesService.update(id, validation.data);
    if (!result) {
      return {
        message: 'Warehouse not found',
        code: 'NOT_FOUND',
        entity: 'Warehouse',
        entityId: id,
      };
    }

    return { warehouse: result };
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => AdjustStockPayload)
  async adjustStock(@Args('input') input: AdjustStockInput): Promise<typeof AdjustStockPayload> {
    const validation = adjustStockSchema.safeParse(input);
    if (!validation.success) {
      return {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        fields: validation.error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      };
    }

    try {
      const stockLevel = await this.inventoryService.adjustStock(validation.data);
      return { stockLevel };
    } catch (error) {
      if (error instanceof InventoryError) {
        return {
          message: error.message,
          code: 'NOT_FOUND',
          entity: 'InventoryItem',
          entityId: validation.data.variantId,
        };
      }
      throw error;
    }
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => ReserveStockPayload)
  async reserveStock(@Args('input') input: ReserveStockInput): Promise<typeof ReserveStockPayload> {
    const validation = reserveStockSchema.safeParse(input);
    if (!validation.success) {
      return {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        fields: validation.error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      };
    }

    try {
      const reservation = await this.inventoryService.reserveStock(
        validation.data.variantId,
        validation.data.warehouseId,
        validation.data.quantity,
        validation.data.expiresAt,
      );
      return { reservation: reservation as unknown as InventoryReservationModel };
    } catch (error) {
      if (error instanceof InsufficientStockError) {
        return {
          message: error.message,
          code: 'INSUFFICIENT_STOCK',
          variantId: error.variantId,
          requested: error.requested,
          available: error.available,
        };
      }
      if (error instanceof InventoryError) {
        return {
          message: error.message,
          code: 'NOT_FOUND',
          entity: 'StockLevel',
          entityId: validation.data.variantId,
        };
      }
      throw error;
    }
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => ReleaseReservationPayload)
  async releaseReservation(@Args('id') id: string): Promise<typeof ReleaseReservationPayload> {
    try {
      const reservation = await this.inventoryService.releaseReservation(id);
      if (!reservation) {
        return {
          message: 'Reservation not found',
          code: 'NOT_FOUND',
          entity: 'InventoryReservation',
          entityId: id,
        };
      }
      return { reservation: reservation as unknown as InventoryReservationModel };
    } catch (error) {
      if (error instanceof InventoryError) {
        return {
          message: error.message,
          code: 'VALIDATION_ERROR',
          fields: [{ field: 'id', message: error.message }],
        };
      }
      throw error;
    }
  }
}
