import { Injectable, Logger } from '@nestjs/common';
import type { ReturnRequest } from '@prisma/client';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { ReturnStateError } from '../../../common/errors/return-state.error.js';
import { NotFoundError } from '../../../common/errors/not-found.error.js';
import { EventOutboxService } from '../../events/services/event-outbox.service.js';
import { PaymentsService } from '../../payments/services/payments.service.js';
import { InventoryService } from '../../inventory/services/inventory.service.js';
import { ReturnsService } from './returns.service.js';

const RETURN_INCLUDE = {
  items: true,
  shipment: true,
} as const;

export interface CompleteInspectionData {
  readonly returnRequestId: string;
  readonly itemConditions: ReadonlyArray<{
    readonly returnItemId: string;
    readonly condition: string;
  }>;
  readonly refundAmount: number;
  readonly adminNotes?: string;
  readonly restockItems?: ReadonlyArray<{
    readonly returnItemId: string;
    readonly warehouseId: string;
  }>;
}

@Injectable()
export class ReturnInspectionService {
  private readonly logger = new Logger(ReturnInspectionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly returnsService: ReturnsService,
    private readonly paymentsService: PaymentsService,
    private readonly inventoryService: InventoryService,
    private readonly outbox: EventOutboxService,
  ) {}

  async startInspection(returnRequestId: string): Promise<ReturnRequest> {
    return this.returnsService.transitionStatus(returnRequestId, 'INSPECTING');
  }

  async completeInspection(data: CompleteInspectionData): Promise<ReturnRequest> {
    // 1. Validate and acquire optimistic lock inside transaction
    //    The lock MUST be acquired before any external calls (refund, restock)
    //    to prevent split-brain: money moving while DB record stays in INSPECTING.
    const returnRequest = await this.prisma.returnRequest.findUnique({
      where: { id: data.returnRequestId },
      include: { items: true, shipment: true },
    });

    if (!returnRequest) {
      throw new NotFoundError('ReturnRequest', data.returnRequestId);
    }

    if (returnRequest.status !== 'INSPECTING') {
      throw new ReturnStateError(
        `Cannot complete inspection for return in status ${returnRequest.status}`,
        returnRequest.status,
        ['REFUND_ISSUED', 'CANCELLED'],
      );
    }

    // 2. Acquire optimistic lock first — transition status atomically
    //    This prevents concurrent completion and ensures the DB record commits
    //    before external side-effects (refund, restock).
    const lockResult = await this.prisma.returnRequest.updateMany({
      where: { id: data.returnRequestId, status: 'INSPECTING' },
      data: {
        status: 'REFUND_ISSUED',
        refundAmount: data.refundAmount,
        ...(data.adminNotes !== undefined ? { adminNotes: data.adminNotes } : {}),
      },
    });

    if (lockResult.count === 0) {
      throw new ReturnStateError(
        'Return request status changed concurrently',
        'INSPECTING',
        ['REFUND_ISSUED', 'CANCELLED'],
      );
    }

    // 3. Process refund (external call — most critical)
    //    Status is already REFUND_ISSUED, so on failure the admin can retry.
    const refund = await this.paymentsService.processRefund(
      returnRequest.orderId,
      data.refundAmount,
      'Return refund',
    );

    this.logger.log(
      `Refund ${refund.id} processed for return ${data.returnRequestId}: ${data.refundAmount}`,
    );

    // 4. Restock items (each in its own call — partial failure acceptable)
    if (data.restockItems && data.restockItems.length > 0) {
      const itemMap = new Map(returnRequest.items.map((item) => [item.id, item]));

      for (const restockItem of data.restockItems) {
        const returnItem = itemMap.get(restockItem.returnItemId);
        if (!returnItem || !returnItem.orderItemId) continue;

        try {
          const orderItem = await this.prisma.orderItem.findUnique({
            where: { id: returnItem.orderItemId },
          });

          if (orderItem?.variantId) {
            await this.inventoryService.adjustStock({
              variantId: orderItem.variantId,
              warehouseId: restockItem.warehouseId,
              quantity: returnItem.quantity,
              type: 'RETURN',
              referenceType: 'return_item',
              referenceId: returnItem.id,
              note: `Restocked from return ${data.returnRequestId}`,
            });

            this.logger.log(
              `Restocked ${returnItem.quantity} of variant ${orderItem.variantId} to warehouse ${restockItem.warehouseId}`,
            );
          }
        } catch (error) {
          this.logger.error(
            `Failed to restock item ${restockItem.returnItemId}: ${error instanceof Error ? error.message : error}`,
          );
          // Continue — restock can be retried manually
        }
      }
    }

    // 5. Final transaction: update item conditions, create restock records, emit event
    return this.prisma.$transaction(async (tx) => {
      for (const ic of data.itemConditions) {
        await tx.returnItem.update({
          where: { id: ic.returnItemId },
          data: { condition: ic.condition as never },
        });
      }

      if (data.restockItems) {
        const itemMap = new Map(returnRequest.items.map((item) => [item.id, item]));

        for (const restockItem of data.restockItems) {
          const returnItem = itemMap.get(restockItem.returnItemId);
          if (!returnItem) continue;

          const orderItem = await tx.orderItem.findUnique({
            where: { id: returnItem.orderItemId },
          });

          if (orderItem?.variantId) {
            await tx.restock.create({
              data: {
                returnItemId: restockItem.returnItemId,
                variantId: orderItem.variantId,
                warehouseId: restockItem.warehouseId,
                quantity: returnItem.quantity,
                restockedAt: new Date(),
              },
            });
          }
        }
      }

      // Update currencyCode from refund response
      await tx.returnRequest.update({
        where: { id: data.returnRequestId },
        data: { currencyCode: refund.currencyCode },
      });

      await this.outbox.create(tx, {
        eventType: 'return.closed',
        aggregateType: 'return',
        aggregateId: data.returnRequestId,
        payload: {
          returnRequestId: data.returnRequestId,
          orderId: returnRequest.orderId,
          outcome: 'refunded',
          refundAmount: data.refundAmount,
          refundId: refund.id,
        },
      });

      this.logger.log(`Inspection completed for return ${data.returnRequestId}`);

      return tx.returnRequest.findUniqueOrThrow({
        where: { id: data.returnRequestId },
        include: RETURN_INCLUDE,
      });
    });
  }
}
