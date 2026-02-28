import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { Job } from 'bullmq';
import { QUEUE_NAMES } from '../../../common/queue/queue.constants.js';
import { EventOutboxService } from './event-outbox.service.js';
import { EventLogService } from './event-log.service.js';
import { WebhookDeliveryService } from './webhook-delivery.service.js';

@Processor(QUEUE_NAMES.EVENTS_OUTBOX)
export class OutboxProcessor extends WorkerHost {
  private readonly logger = new Logger(OutboxProcessor.name);

  constructor(
    private readonly outboxService: EventOutboxService,
    private readonly eventLogService: EventLogService,
    private readonly webhookDeliveryService: WebhookDeliveryService,
    private readonly eventEmitter: EventEmitter2,
  ) {
    super();
  }

  async process(job: Job): Promise<void> {
    if (job.name === 'poll-outbox') {
      await this.pollOutbox();
    }
  }

  private async pollOutbox(): Promise<void> {
    const events = await this.outboxService.claimPendingBatch(50);

    if (events.length === 0) return;

    this.logger.debug(`Processing ${events.length} outbox events`);

    for (const event of events) {
      try {
        // 1. Emit to internal event bus
        this.eventEmitter.emit(event.eventType, {
          id: event.id,
          type: event.eventType,
          aggregateType: event.aggregateType,
          aggregateId: event.aggregateId,
          payload: event.payload,
          occurredAt: event.createdAt,
        });

        // 2. Fan out webhooks
        await this.webhookDeliveryService.fanOut(event);

        // 3. Write audit log
        await this.eventLogService.create({
          eventType: event.eventType,
          aggregateType: event.aggregateType,
          aggregateId: event.aggregateId,
          payload: event.payload as Record<string, unknown>,
        });

        // 4. Mark published
        await this.outboxService.markPublished(event.id);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.error(`Failed to process outbox event ${event.id}: ${message}`);
        await this.outboxService.markFailed(event.id, message);
      }
    }
  }
}
