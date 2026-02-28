import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { createHmac } from 'node:crypto';
import type { Queue } from 'bullmq';
import type { EventOutbox, WebhookDelivery, Prisma } from '@prisma/client';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { AppConfigService } from '../../../common/config/config.service.js';
import { QUEUE_NAMES } from '../../../common/queue/queue.constants.js';
import { WebhookSubscriptionService } from './webhook-subscription.service.js';
import type { WebhookPayloadEnvelope } from '../types/event-payload.type.js';

@Injectable()
export class WebhookDeliveryService {
  private readonly logger = new Logger(WebhookDeliveryService.name);
  private readonly timeoutMs: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfigService,
    private readonly subscriptionService: WebhookSubscriptionService,
    @InjectQueue(QUEUE_NAMES.WEBHOOK_DELIVERY) private readonly webhookQueue: Queue,
  ) {
    this.timeoutMs = this.config.get('WEBHOOK_TIMEOUT_MS');
  }

  async fanOut(event: EventOutbox): Promise<void> {
    const subscriptions = await this.subscriptionService.findActiveByEventType(event.eventType);
    if (subscriptions.length === 0) return;

    const payload = this.buildPayload(event);

    for (const subscription of subscriptions) {
      const delivery = await this.prisma.webhookDelivery.create({
        data: {
          webhookSubscriptionId: subscription.id,
          eventOutboxId: event.id,
          status: 'PENDING',
          requestBody: payload as unknown as Prisma.InputJsonValue,
        },
      });

      await this.webhookQueue.add(
        'deliver',
        { deliveryId: delivery.id },
        {
          attempts: this.config.get('WEBHOOK_MAX_ATTEMPTS'),
          backoff: { type: 'exponential', delay: 1000 },
        },
      );
    }

    this.logger.debug(
      `Fan-out: ${subscriptions.length} webhook deliveries queued for event ${event.id}`,
    );
  }

  async deliver(deliveryId: string): Promise<void> {
    const delivery = await this.prisma.webhookDelivery.findUnique({
      where: { id: deliveryId },
      include: { webhookSubscription: true },
    });

    if (!delivery) {
      this.logger.warn(`Webhook delivery ${deliveryId} not found`);
      return;
    }

    const { webhookSubscription: subscription } = delivery;
    const secret = this.subscriptionService.decryptSecret(subscription);
    const body = JSON.stringify(delivery.requestBody);
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const signature = this.sign(timestamp, body, secret);

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Webhook-Id': delivery.id,
      'X-Webhook-Timestamp': timestamp,
      'X-Webhook-Signature': signature,
      ...((subscription.headers as Record<string, string>) ?? {}),
    };

    await this.prisma.webhookDelivery.update({
      where: { id: deliveryId },
      data: { status: 'SENDING', attempts: { increment: 1 } },
    });

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);

      const response = await fetch(subscription.url, {
        method: 'POST',
        headers,
        body,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      const responseBody = await response.text().catch(() => '');

      if (response.ok) {
        await this.prisma.webhookDelivery.update({
          where: { id: deliveryId },
          data: {
            status: 'SUCCEEDED',
            httpStatusCode: response.status,
            responseBody,
          },
        });
        this.logger.debug(`Webhook delivery ${deliveryId} succeeded (${response.status})`);
      } else {
        throw new Error(`HTTP ${response.status}: ${responseBody.slice(0, 500)}`);
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      await this.prisma.webhookDelivery.update({
        where: { id: deliveryId },
        data: {
          status: 'FAILED',
          lastError: errorMessage,
        },
      });
      this.logger.warn(`Webhook delivery ${deliveryId} failed: ${errorMessage}`);
      throw error; // Re-throw for BullMQ retry
    }
  }

  sign(timestamp: string, body: string, secret: string): string {
    const mac = createHmac('sha256', secret)
      .update(`${timestamp}.${body}`)
      .digest('hex');
    return `sha256=${mac}`;
  }

  buildPayload(event: EventOutbox): WebhookPayloadEnvelope {
    return {
      id: event.id,
      type: event.eventType,
      version: event.eventVersion,
      occurredAt: event.createdAt.toISOString(),
      aggregate: {
        type: event.aggregateType,
        id: event.aggregateId,
      },
      data: event.payload as Record<string, unknown>,
    };
  }

  async findBySubscriptionId(subscriptionId: string): Promise<WebhookDelivery[]> {
    return this.prisma.webhookDelivery.findMany({
      where: { webhookSubscriptionId: subscriptionId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }
}
