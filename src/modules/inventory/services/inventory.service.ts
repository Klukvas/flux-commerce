import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { InsufficientStockError } from '../../../common/errors/insufficient-stock.error.js';
import { BusinessError } from '../../../common/errors/business.error.js';
import { EventOutboxService } from '../../events/services/event-outbox.service.js';
import type {
  InventoryItem,
  StockLevel,
  InventoryReservation,
  InventoryMovement,
  InventoryMovementType,
} from '@prisma/client';

export class InventoryError extends BusinessError {
  readonly code = 'INVENTORY_ERROR';
}

export interface AdjustStockData {
  readonly variantId: string;
  readonly warehouseId: string;
  readonly quantity: number;
  readonly type: InventoryMovementType;
  readonly referenceType?: string;
  readonly referenceId?: string;
  readonly note?: string;
}

export interface AvailabilityResult {
  readonly available: boolean;
  readonly currentStock: number;
}

@Injectable()
export class InventoryService {
  private readonly logger = new Logger(InventoryService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly outbox: EventOutboxService,
  ) {}

  async ensureInventoryItem(variantId: string): Promise<InventoryItem> {
    const existing = await this.prisma.inventoryItem.findUnique({
      where: { variantId },
    });

    if (existing) return existing;

    return this.prisma.inventoryItem.create({
      data: { variantId },
    });
  }

  async adjustStock(input: AdjustStockData): Promise<StockLevel> {
    return this.prisma.$transaction(async (tx) => {
      const inventoryItem = await this.ensureInventoryItemInTx(tx, input.variantId);

      // Use upsert with atomic increment to prevent race conditions
      const stockLevel = await tx.stockLevel.upsert({
        where: {
          inventoryItemId_warehouseId: {
            inventoryItemId: inventoryItem.id,
            warehouseId: input.warehouseId,
          },
        },
        create: {
          inventoryItemId: inventoryItem.id,
          warehouseId: input.warehouseId,
          onHand: input.quantity,
          reserved: 0,
          available: input.quantity,
        },
        update: {
          onHand: { increment: input.quantity },
          available: { increment: input.quantity },
        },
      });

      // Guard against negative stock (rolls back transaction)
      if (stockLevel.onHand < 0 || stockLevel.available < 0) {
        throw new InventoryError(
          `Stock adjustment would result in negative stock for variant ${input.variantId}`,
        );
      }

      await tx.inventoryMovement.create({
        data: {
          stockLevelId: stockLevel.id,
          type: input.type,
          quantity: input.quantity,
          referenceType: input.referenceType,
          referenceId: input.referenceId,
          note: input.note,
        },
      });

      const LOW_STOCK_THRESHOLD = 10;
      if (stockLevel.available <= LOW_STOCK_THRESHOLD && stockLevel.available >= 0) {
        await this.outbox.create(tx, {
          eventType: 'inventory.low_stock',
          aggregateType: 'inventory',
          aggregateId: stockLevel.id,
          payload: {
            variantId: input.variantId,
            warehouseId: input.warehouseId,
            available: stockLevel.available,
          },
        });
      }

      this.logger.log(
        `Adjusted stock for variant ${input.variantId} at warehouse ${input.warehouseId}: ${input.quantity > 0 ? '+' : ''}${input.quantity} (${input.type})`,
      );

      return stockLevel;
    });
  }

  async reserveStock(
    variantId: string,
    warehouseId: string,
    quantity: number,
    expiresAt: Date,
    checkoutId?: string,
  ): Promise<InventoryReservation> {
    return this.prisma.$transaction(async (tx) => {
      const inventoryItem = await tx.inventoryItem.findUnique({
        where: { variantId },
      });

      if (!inventoryItem) {
        throw new InventoryError(`Inventory item not found for variant ${variantId}`);
      }

      // Lock the row with SELECT ... FOR UPDATE
      const lockedRows = await tx.$queryRaw<StockLevel[]>`
        SELECT id, inventory_item_id AS "inventoryItemId", warehouse_id AS "warehouseId",
               on_hand AS "onHand", reserved, available
        FROM stock_levels
        WHERE inventory_item_id = ${inventoryItem.id}
          AND warehouse_id = ${warehouseId}
        FOR UPDATE
      `;

      const stockLevel = lockedRows[0];
      if (!stockLevel) {
        throw new InventoryError(
          `No stock level found for variant ${variantId} at warehouse ${warehouseId}`,
        );
      }

      if (stockLevel.available < quantity) {
        throw new InsufficientStockError(variantId, quantity, stockLevel.available);
      }

      await tx.stockLevel.update({
        where: { id: stockLevel.id },
        data: {
          available: { decrement: quantity },
          reserved: { increment: quantity },
        },
      });

      const reservation = await tx.inventoryReservation.create({
        data: {
          stockLevelId: stockLevel.id,
          quantity,
          status: 'PENDING',
          expiresAt,
          checkoutId,
        },
      });

      this.logger.log(
        `Reserved ${quantity} units for variant ${variantId} at warehouse ${warehouseId}`,
      );

      return reservation;
    });
  }

  async confirmReservation(id: string): Promise<InventoryReservation | null> {
    return this.prisma.$transaction(async (tx) => {
      const reservation = await tx.inventoryReservation.findUnique({
        where: { id },
        include: { stockLevel: true },
      });

      if (!reservation) return null;

      if (reservation.status !== 'PENDING') {
        throw new InventoryError(`Cannot confirm reservation with status ${reservation.status}`);
      }

      // Atomic: decrement both onHand (goods shipped) and reserved (no longer reserved)
      await tx.stockLevel.update({
        where: { id: reservation.stockLevelId },
        data: {
          onHand: { decrement: reservation.quantity },
          reserved: { decrement: reservation.quantity },
        },
      });

      await tx.inventoryMovement.create({
        data: {
          stockLevelId: reservation.stockLevelId,
          type: 'SALE',
          quantity: -reservation.quantity,
          referenceType: 'reservation',
          referenceId: reservation.id,
          note: `Confirmed reservation ${id}`,
        },
      });

      const updated = await tx.inventoryReservation.update({
        where: { id },
        data: { status: 'CONFIRMED' },
      });

      this.logger.log(`Confirmed reservation ${id}`);
      return updated;
    });
  }

  async releaseReservation(id: string): Promise<InventoryReservation | null> {
    return this.prisma.$transaction(async (tx) => {
      const reservation = await tx.inventoryReservation.findUnique({
        where: { id },
        include: { stockLevel: true },
      });

      if (!reservation) return null;

      if (reservation.status !== 'PENDING' && reservation.status !== 'CONFIRMED') {
        throw new InventoryError(`Cannot release reservation with status ${reservation.status}`);
      }

      if (reservation.status === 'CONFIRMED') {
        // CONFIRMED: onHand was already decremented, restore it + available
        await tx.stockLevel.update({
          where: { id: reservation.stockLevelId },
          data: {
            onHand: { increment: reservation.quantity },
            available: { increment: reservation.quantity },
          },
        });
      } else {
        // PENDING: move from reserved back to available
        await tx.stockLevel.update({
          where: { id: reservation.stockLevelId },
          data: {
            available: { increment: reservation.quantity },
            reserved: { decrement: reservation.quantity },
          },
        });
      }

      await tx.inventoryMovement.create({
        data: {
          stockLevelId: reservation.stockLevelId,
          type: 'RETURN',
          quantity: reservation.quantity,
          referenceType: 'reservation',
          referenceId: reservation.id,
          note: `Released ${reservation.status.toLowerCase()} reservation ${id}`,
        },
      });

      const updated = await tx.inventoryReservation.update({
        where: { id },
        data: { status: 'RELEASED' },
      });

      this.logger.log(`Released reservation ${id}`);
      return updated;
    });
  }

  async checkAvailability(variantId: string, quantity: number): Promise<AvailabilityResult> {
    const inventoryItem = await this.prisma.inventoryItem.findUnique({
      where: { variantId },
      include: { stockLevels: true },
    });

    if (!inventoryItem) {
      return { available: false, currentStock: 0 };
    }

    const totalAvailable = inventoryItem.stockLevels.reduce((sum, sl) => sum + sl.available, 0);

    return {
      available: totalAvailable >= quantity,
      currentStock: totalAvailable,
    };
  }

  async searchVariants(query: string, limit: number = 20) {
    const take = Math.min(Math.max(1, limit), 50);
    const search = query.trim();
    if (!search) return [];

    return this.prisma.productVariant.findMany({
      where: {
        deletedAt: null,
        product: { deletedAt: null },
        OR: [
          { id: { equals: search } },
          { sku: { contains: search, mode: 'insensitive' } },
          { name: { contains: search, mode: 'insensitive' } },
          { product: { name: { contains: search, mode: 'insensitive' } } },
        ],
      },
      include: {
        product: { select: { name: true } },
      },
      take,
      orderBy: { createdAt: 'desc' },
    });
  }

  async getInventoryItem(variantId: string): Promise<InventoryItem | null> {
    return this.prisma.inventoryItem.findUnique({
      where: { variantId },
      include: { stockLevels: true },
    });
  }

  async getStockLevel(variantId: string, warehouseId: string): Promise<StockLevel | null> {
    const inventoryItem = await this.prisma.inventoryItem.findUnique({
      where: { variantId },
    });

    if (!inventoryItem) return null;

    return this.prisma.stockLevel.findUnique({
      where: {
        inventoryItemId_warehouseId: {
          inventoryItemId: inventoryItem.id,
          warehouseId,
        },
      },
    });
  }

  async getMovements(stockLevelId: string, limit?: number): Promise<InventoryMovement[]> {
    return this.prisma.inventoryMovement.findMany({
      where: { stockLevelId },
      orderBy: { createdAt: 'desc' },
      take: limit ?? 50,
    });
  }

  private async ensureInventoryItemInTx(
    tx: Prisma.TransactionClient,
    variantId: string,
  ): Promise<InventoryItem> {
    const existing = await tx.inventoryItem.findUnique({
      where: { variantId },
    });

    if (existing) return existing;

    return tx.inventoryItem.create({
      data: { variantId },
    });
  }
}
