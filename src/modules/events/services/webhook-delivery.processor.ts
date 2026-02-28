import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import { QUEUE_NAMES } from '../../../common/queue/queue.constants.js';
import { WebhookDeliveryService } from './webhook-delivery.service.js';

@Processor(QUEUE_NAMES.WEBHOOK_DELIVERY)
export class WebhookDeliveryProcessor extends WorkerHost {
  private readonly logger = new Logger(WebhookDeliveryProcessor.name);

  constructor(private readonly webhookDeliveryService: WebhookDeliveryService) {
    super();
  }

  async process(job: Job<{ deliveryId: string }>): Promise<void> {
    const { deliveryId } = job.data;
    this.logger.debug(`Processing webhook delivery ${deliveryId}`);
    await this.webhookDeliveryService.deliver(deliveryId);
  }
}
