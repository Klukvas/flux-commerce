import { Injectable, Logger } from '@nestjs/common';
import type { EventOutbox, Prisma } from '@prisma/client';
import { PrismaService } from '../../../common/database/prisma.service.js';
import type { CreateEventData } from '../types/event-payload.type.js';

const MAX_ATTEMPTS = 5;

@Injectable()
export class EventOutboxService {
  private readonly logger = new Logger(EventOutboxService.name);

  constructor(private readonly prisma: PrismaService) {}

  async create(tx: Prisma.TransactionClient, data: CreateEventData): Promise<EventOutbox> {
    const event = await tx.eventOutbox.create({
      data: {
        aggregateType: data.aggregateType,
        aggregateId: data.aggregateId,
        eventType: data.eventType,
        eventVersion: data.eventVersion ?? 1,
        payload: data.payload as Prisma.InputJsonValue,
        status: 'PENDING',
      },
    });

    this.logger.debug(`Created outbox event ${event.id} (${data.eventType})`);
    return event;
  }

  async claimPendingBatch(batchSize: number = 50): Promise<EventOutbox[]> {
    // Atomic claim: mark PENDING → PROCESSING and return claimed rows
    const now = new Date();

    await this.prisma.eventOutbox.updateMany({
      where: {
        status: 'PENDING',
      },
      data: {
        status: 'PROCESSING',
        updatedAt: now,
      },
    });

    return this.prisma.eventOutbox.findMany({
      where: {
        status: 'PROCESSING',
        updatedAt: now,
      },
      orderBy: { createdAt: 'asc' },
      take: batchSize,
    });
  }

  async markPublished(id: string): Promise<void> {
    await this.prisma.eventOutbox.update({
      where: { id },
      data: {
        status: 'PUBLISHED',
        publishedAt: new Date(),
      },
    });
  }

  async markFailed(id: string, error: string): Promise<void> {
    const event = await this.prisma.eventOutbox.findUnique({ where: { id } });
    if (!event) return;

    const newAttempts = event.attempts + 1;
    const status = newAttempts >= MAX_ATTEMPTS ? 'FAILED' : 'PENDING';

    await this.prisma.eventOutbox.update({
      where: { id },
      data: {
        status,
        attempts: newAttempts,
        lastError: error,
      },
    });

    if (status === 'FAILED') {
      this.logger.error(`Event ${id} permanently failed after ${MAX_ATTEMPTS} attempts: ${error}`);
    }
  }
}
