import { Logger } from '@nestjs/common';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { QUEUE_NAMES } from '../../../common/queue/queue.constants.js';

@Processor(QUEUE_NAMES.CLEANUP)
export class ReservationCleanupProcessor extends WorkerHost {
  private readonly logger = new Logger(ReservationCleanupProcessor.name);

  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async process(job: Job): Promise<void> {
    if (job.name !== 'expire-reservations') return;

    this.logger.log('Starting expired reservation cleanup');

    const now = new Date();

    const expiredReservations = await this.prisma.inventoryReservation.findMany({
      where: {
        status: 'PENDING',
        expiresAt: { lt: now },
      },
      include: { stockLevel: true },
    });

    if (expiredReservations.length === 0) {
      this.logger.log('No expired reservations found');
      return;
    }

    let expiredCount = 0;

    for (const reservation of expiredReservations) {
      try {
        await this.prisma.$transaction(async (tx) => {
          // Re-check status inside transaction (idempotency guard)
          const current = await tx.inventoryReservation.findUnique({
            where: { id: reservation.id },
          });

          if (!current || current.status !== 'PENDING') return;

          await tx.inventoryReservation.update({
            where: { id: reservation.id },
            data: { status: 'EXPIRED' },
          });

          // Use atomic increment/decrement to avoid stale snapshot
          await tx.stockLevel.update({
            where: { id: reservation.stockLevelId },
            data: {
              available: { increment: reservation.quantity },
              reserved: { decrement: reservation.quantity },
            },
          });
        });
        expiredCount++;
      } catch (error) {
        this.logger.error(
          `Failed to expire reservation ${reservation.id}: ${error instanceof Error ? error.message : 'Unknown error'}`,
        );
      }
    }

    this.logger.log(`Expired ${expiredCount} of ${expiredReservations.length} reservations`);
  }
}
