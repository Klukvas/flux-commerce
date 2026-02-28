import { Injectable, Logger, Inject } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { PaymentError } from '../../../common/errors/payment.error.js';
import {
  PAYMENT_PROVIDER_ADAPTER,
  type PaymentProviderAdapter,
} from '../adapters/payment-provider.interface.js';
import { PaymentsService } from './payments.service.js';

@Injectable()
export class WebhookProcessorService {
  private readonly logger = new Logger(WebhookProcessorService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly payments: PaymentsService,
    @Inject(PAYMENT_PROVIDER_ADAPTER)
    private readonly provider: PaymentProviderAdapter,
  ) {}

  async process(provider: string, rawBody: Buffer, signature: string): Promise<void> {
    const event = await this.provider.verifyWebhookSignature(rawBody, signature);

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
      await this.payments.handleWebhookEvent(event.eventType, event.data);

      await this.prisma.paymentWebhookLog.update({
        where: { id: log.id },
        data: { status: 'PROCESSED', processedAt: new Date() },
      });

      this.logger.log(`Processed webhook event ${event.eventId} (${event.eventType})`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';

      await this.prisma.paymentWebhookLog.update({
        where: { id: log.id },
        data: { status: 'FAILED', errorMessage: message },
      });

      throw new PaymentError(`Webhook processing failed: ${message}`);
    }
  }
}
