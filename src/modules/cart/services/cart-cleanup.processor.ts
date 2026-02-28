import { Logger } from '@nestjs/common';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import type { Job } from 'bullmq';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { QUEUE_NAMES } from '../../../common/queue/queue.constants.js';

const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000;

@Processor(QUEUE_NAMES.CLEANUP)
export class CartCleanupProcessor extends WorkerHost {
  private readonly logger = new Logger(CartCleanupProcessor.name);

  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async process(job: Job): Promise<void> {
    if (job.name !== 'expire-carts') return;

    const now = new Date();
    const ninetyDaysAgo = new Date(Date.now() - NINETY_DAYS_MS);

    const expiredResult = await this.prisma.cart.updateMany({
      where: {
        status: 'ACTIVE',
        customerId: null,
        expiresAt: { lt: now },
      },
      data: { status: 'EXPIRED' },
    });

    const abandonedResult = await this.prisma.cart.updateMany({
      where: {
        status: 'ACTIVE',
        updatedAt: { lt: ninetyDaysAgo },
      },
      data: { status: 'ABANDONED' },
    });

    this.logger.log(
      `Cart cleanup complete: ${expiredResult.count} expired, ${abandonedResult.count} abandoned`,
    );
  }
}
