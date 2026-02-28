import { Injectable, Logger, Inject } from '@nestjs/common';
import type { PaymentIntent, Refund } from '@prisma/client';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { PaymentError } from '../../../common/errors/payment.error.js';
import {
  PAYMENT_PROVIDER_ADAPTER,
  type PaymentProviderAdapter,
} from '../adapters/payment-provider.interface.js';
import { EventOutboxService } from '../../events/services/event-outbox.service.js';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(PAYMENT_PROVIDER_ADAPTER)
    private readonly provider: PaymentProviderAdapter,
    private readonly outbox: EventOutboxService,
  ) {}

  async createIntent(
    orderId: string,
    amount: number,
    currencyCode: string,
  ): Promise<PaymentIntent> {
    const result = await this.provider.createPaymentIntent({
      amount,
      currencyCode,
      metadata: { orderId },
    });

    const intent = await this.prisma.$transaction(async (tx) => {
      const created = await tx.paymentIntent.create({
        data: {
          orderId,
          provider: this.provider.providerName,
          externalId: result.externalId,
          status: 'REQUIRES_PAYMENT',
          amount,
          currencyCode,
          clientSecret: result.clientSecret,
        },
      });

      await tx.paymentTransaction.create({
        data: {
          paymentIntentId: created.id,
          type: 'AUTHORIZATION',
          status: 'PENDING',
          amount,
          currencyCode,
          externalId: result.externalId,
        },
      });

      return created;
    });

    this.logger.log(`Created payment intent ${intent.id} for order ${orderId}`);
    return intent;
  }

  async captureIntent(intentId: string): Promise<PaymentIntent> {
    const intent = await this.prisma.paymentIntent.findUnique({ where: { id: intentId } });
    if (!intent) throw new PaymentError(`Payment intent ${intentId} not found`);
    if (!intent.externalId) throw new PaymentError('No external ID for payment intent');
    if (intent.status !== 'REQUIRES_PAYMENT') {
      throw new PaymentError(
        `Cannot capture payment intent in status ${intent.status}, expected REQUIRES_PAYMENT`,
      );
    }

    const result = await this.provider.capturePaymentIntent(intent.externalId);

    const updated = await this.prisma.$transaction(async (tx) => {
      const updatedIntent = await tx.paymentIntent.update({
        where: { id: intentId },
        data: { status: 'SUCCEEDED' },
      });

      await tx.paymentTransaction.create({
        data: {
          paymentIntentId: intentId,
          type: 'CAPTURE',
          status: 'SUCCESS',
          amount: result.amount,
          currencyCode: intent.currencyCode,
          externalId: result.externalId,
        },
      });

      return updatedIntent;
    });

    this.logger.log(`Captured payment intent ${intentId}`);
    return updated;
  }

  async voidIntent(intentId: string): Promise<PaymentIntent> {
    const intent = await this.prisma.paymentIntent.findUnique({ where: { id: intentId } });
    if (!intent) throw new PaymentError(`Payment intent ${intentId} not found`);
    if (!intent.externalId) throw new PaymentError('No external ID for payment intent');
    if (intent.status === 'CANCELLED' || intent.status === 'SUCCEEDED') {
      throw new PaymentError(`Cannot void payment intent in terminal status ${intent.status}`);
    }

    await this.provider.voidPaymentIntent(intent.externalId);

    const updated = await this.prisma.$transaction(async (tx) => {
      const updatedIntent = await tx.paymentIntent.update({
        where: { id: intentId },
        data: { status: 'CANCELLED' },
      });

      await tx.paymentTransaction.create({
        data: {
          paymentIntentId: intentId,
          type: 'VOID',
          status: 'SUCCESS',
          amount: intent.amount,
          currencyCode: intent.currencyCode,
          externalId: intent.externalId,
        },
      });

      return updatedIntent;
    });

    this.logger.log(`Voided payment intent ${intentId}`);
    return updated;
  }

  async processRefund(orderId: string, amount: number, reason?: string): Promise<Refund> {
    const intent = await this.prisma.paymentIntent.findFirst({
      where: { orderId, status: 'SUCCEEDED' },
      include: { transactions: { where: { type: 'CAPTURE', status: 'SUCCESS' } } },
    });

    if (!intent) {
      throw new PaymentError('No successful payment found for this order');
    }

    if (!intent.externalId) {
      throw new PaymentError('No external ID for payment intent');
    }

    const captureTransaction = intent.transactions[0];
    if (!captureTransaction) {
      throw new PaymentError('Cannot refund: no capture transaction found');
    }

    const totalRefunded = await this.prisma.refund.aggregate({
      where: { orderId, status: 'PROCESSED' },
      _sum: { amount: true },
    });
    const alreadyRefunded = totalRefunded._sum.amount ?? 0;
    if (alreadyRefunded + amount > intent.amount) {
      throw new PaymentError(
        `Refund of ${amount} exceeds remaining refundable amount of ${intent.amount - alreadyRefunded}`,
      );
    }

    const result = await this.provider.createRefund(intent.externalId, amount);

    const refund = await this.prisma.$transaction(async (tx) => {
      const created = await tx.refund.create({
        data: {
          orderId,
          paymentTransactionId: captureTransaction.id,
          amount,
          currencyCode: intent.currencyCode,
          reason,
          status: 'PROCESSED',
          processedAt: new Date(),
        },
      });

      await tx.paymentTransaction.create({
        data: {
          paymentIntentId: intent.id,
          type: 'REFUND',
          status: 'SUCCESS',
          amount,
          currencyCode: intent.currencyCode,
          externalId: result.externalId,
        },
      });

      return created;
    });

    this.logger.log(`Processed refund of ${amount} for order ${orderId}`);
    return refund;
  }

  async handleWebhookEvent(eventType: string, data: Record<string, unknown>): Promise<void> {
    const externalId = data['id'] as string | undefined;
    if (!externalId) return;

    const intent = await this.prisma.paymentIntent.findFirst({
      where: { externalId },
    });

    if (!intent) {
      this.logger.warn(`Webhook received for unknown payment intent: ${externalId}`);
      return;
    }

    if (eventType === 'payment_intent.succeeded') {
      await this.prisma.$transaction(async (tx) => {
        await tx.paymentIntent.update({
          where: { id: intent.id },
          data: { status: 'SUCCEEDED' },
        });

        await this.outbox.create(tx, {
          eventType: 'payment.captured',
          aggregateType: 'payment',
          aggregateId: intent.id,
          payload: {
            paymentIntentId: intent.id,
            orderId: intent.orderId,
            amount: intent.amount,
            currencyCode: intent.currencyCode,
          },
        });
      });
      this.logger.log(`Payment intent ${intent.id} succeeded via webhook`);
    } else if (eventType === 'payment_intent.payment_failed') {
      await this.prisma.$transaction(async (tx) => {
        await tx.paymentIntent.update({
          where: { id: intent.id },
          data: { status: 'FAILED' },
        });

        await this.outbox.create(tx, {
          eventType: 'payment.failed',
          aggregateType: 'payment',
          aggregateId: intent.id,
          payload: {
            paymentIntentId: intent.id,
            orderId: intent.orderId,
            amount: intent.amount,
            currencyCode: intent.currencyCode,
          },
        });
      });
      this.logger.log(`Payment intent ${intent.id} failed via webhook`);
    } else {
      this.logger.warn(`Unhandled webhook event type: ${eventType} for intent ${intent.id}`);
    }
  }

  async findIntentByOrderId(orderId: string): Promise<PaymentIntent | null> {
    return this.prisma.paymentIntent.findFirst({
      where: { orderId },
      include: { transactions: true },
      orderBy: { createdAt: 'desc' },
    });
  }
}
