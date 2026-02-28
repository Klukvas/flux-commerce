import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import { QUEUE_NAMES } from '../../../common/queue/queue.constants.js';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { InventoryService } from '../../inventory/services/inventory.service.js';
import { IdempotencyService } from '../../payments/services/idempotency.service.js';

@Processor(QUEUE_NAMES.CLEANUP)
export class CheckoutCleanupProcessor extends WorkerHost {
  private readonly logger = new Logger(CheckoutCleanupProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly inventory: InventoryService,
    private readonly idempotency: IdempotencyService,
  ) {
    super();
  }

  async process(job: Job): Promise<void> {
    switch (job.name) {
      case 'expire-checkouts':
        await this.expireCheckouts();
        break;
      case 'expire-idempotency-keys':
        await this.idempotency.cleanupExpired();
        break;
      default:
        this.logger.warn(`Unknown cleanup job: ${job.name}`);
    }
  }

  private async expireCheckouts(): Promise<void> {
    const now = new Date();
    const terminalStatuses = ['COMPLETED', 'EXPIRED'];

    const expiredCheckouts = await this.prisma.checkout.findMany({
      where: {
        expiresAt: { lt: now },
        status: { notIn: terminalStatuses as never },
      },
      select: { id: true, cartId: true },
    });

    if (expiredCheckouts.length === 0) return;

    for (const checkout of expiredCheckouts) {
      // Release any reservations tied to this checkout
      const reservations = await this.prisma.inventoryReservation.findMany({
        where: {
          checkoutId: checkout.id,
          status: { in: ['PENDING', 'CONFIRMED'] },
        },
      });

      for (const reservation of reservations) {
        try {
          await this.inventory.releaseReservation(reservation.id);
        } catch (error) {
          this.logger.error(
            `Failed to release reservation ${reservation.id}: ${error instanceof Error ? error.message : 'unknown'}`,
          );
        }
      }

      await this.prisma.checkout.update({
        where: { id: checkout.id },
        data: { status: 'EXPIRED' },
      });
    }

    this.logger.log(`Expired ${expiredCheckouts.length} checkouts`);
  }
}
