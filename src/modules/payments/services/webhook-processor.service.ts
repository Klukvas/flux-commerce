import { Injectable, Logger, Inject } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { RedisService } from '../../../common/redis/redis.service.js';
import { PaymentError } from '../../../common/errors/payment.error.js';
import {
  PAYMENT_PROVIDER_REGISTRY,
  type PaymentProviderRegistry,
} from '../adapters/payment-provider.interface.js';
import { PaymentsService } from './payments.service.js';

const WEBHOOK_DEDUP_TTL = 86400; // 24 hours

@Injectable()
export class WebhookProcessorService {
  private readonly logger = new Logger(WebhookProcessorService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly payments: PaymentsService,
    @Inject(PAYMENT_PROVIDER_REGISTRY)
    private readonly registry: PaymentProviderRegistry,
  ) {}

  async process(provider: string, rawBody: Buffer, signature: string): Promise<void> {
    const adapter = this.registry.get(provider);
    const event = await adapter.verifyWebhookSignature(rawBody, signature);

    // Redis pre-check: fast dedup without hitting DB
    const dedupKey = `webhook:${provider}:${event.eventId}`;
    const isNew = await this.redis
      .set(dedupKey, '1', 'EX', WEBHOOK_DEDUP_TTL, 'NX')
      .catch(() => 'OK'); // Redis unavailable → proceed to DB dedup
    if (!isNew) {
      this.logger.log(`Duplicate webhook event ${event.eventId}, skipping (cache)`);
      return;
    }

    // Atomic dedup via unique constraint violation (avoids TOCTOU race)
    let log;
    try {
      log = await this.prisma.paymentWebhookLog.create({
        data: {
          provider,
          providerEventId: event.eventId,
          eventType: event.eventType,
          payload: event.data as Prisma.InputJsonValue,
          status: 'RECEIVED',
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        this.logger.log(`Duplicate webhook event ${event.eventId}, skipping`);
        return;
      }
      throw error;
    }

    try {
      await this.payments.handleWebhookEvent(provider, event.eventType, event.data);

      await this.prisma.paymentWebhookLog.update({
        where: { id: log.id },
        data: { status: 'PROCESSED', processedAt: new Date() },
      });

      this.logger.log(`Processed webhook event ${event.eventId} (${event.eventType})`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';

      // Remove Redis key so retry can proceed
      await this.redis.del(dedupKey).catch(() => {});

      await this.prisma.paymentWebhookLog.update({
        where: { id: log.id },
        data: { status: 'FAILED', errorMessage: message },
      });

      throw new PaymentError(`Webhook processing failed: ${message}`);
    }
  }
}
