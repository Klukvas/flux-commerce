import { Injectable, Logger } from '@nestjs/common';
import Stripe from 'stripe';
import { AppConfigService } from '../../../common/config/config.service.js';
import { PaymentError } from '../../../common/errors/payment.error.js';
import type {
  PaymentProviderAdapter,
  CreatePaymentIntentParams,
  CreatePaymentIntentResult,
  CaptureResult,
  VoidResult,
  CreateRefundResult,
  WebhookVerificationResult,
} from './payment-provider.interface.js';

const STRIPE_EVENT_MAP: ReadonlyMap<string, string> = new Map([
  ['payment_intent.succeeded', 'payment.succeeded'],
  ['payment_intent.payment_failed', 'payment.failed'],
]);

@Injectable()
export class StripeAdapter implements PaymentProviderAdapter {
  readonly providerName = 'stripe';
  private readonly logger = new Logger(StripeAdapter.name);
  private stripe: Stripe | null = null;
  private webhookSecret: string | undefined;

  constructor(private readonly config: AppConfigService) {}

  private getStripe(): Stripe {
    if (this.stripe) return this.stripe;

    const secretKey = this.config.get('STRIPE_SECRET_KEY');
    if (!secretKey) {
      throw new PaymentError('Stripe secret key not configured');
    }

    this.stripe = new Stripe(secretKey);

    const webhookSecret = this.config.get('STRIPE_WEBHOOK_SECRET');
    if (!webhookSecret) {
      throw new PaymentError('Stripe webhook secret not configured');
    }
    this.webhookSecret = webhookSecret;

    return this.stripe;
  }

  async createPaymentIntent(params: CreatePaymentIntentParams): Promise<CreatePaymentIntentResult> {
    const stripe = this.getStripe();

    try {
      const intent = await stripe.paymentIntents.create({
        amount: params.amount,
        currency: params.currencyCode.toLowerCase(),
        metadata: params.metadata,
        automatic_payment_methods: { enabled: true },
      });

      this.logger.log(`Created Stripe payment intent ${intent.id}`);

      return {
        externalId: intent.id,
        clientSecret: intent.client_secret ?? '',
        status: intent.status,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown Stripe error';
      throw new PaymentError(`Failed to create payment intent: ${message}`);
    }
  }

  async capturePaymentIntent(externalId: string): Promise<CaptureResult> {
    const stripe = this.getStripe();

    try {
      const intent = await stripe.paymentIntents.capture(externalId);
      return {
        externalId: intent.id,
        status: intent.status,
        amount: intent.amount,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown Stripe error';
      throw new PaymentError(`Failed to capture payment intent: ${message}`);
    }
  }

  async voidPaymentIntent(externalId: string): Promise<VoidResult> {
    const stripe = this.getStripe();

    try {
      const intent = await stripe.paymentIntents.cancel(externalId);
      return {
        externalId: intent.id,
        status: intent.status,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown Stripe error';
      throw new PaymentError(`Failed to void payment intent: ${message}`);
    }
  }

  async createRefund(externalId: string, amount: number): Promise<CreateRefundResult> {
    const stripe = this.getStripe();

    try {
      const refund = await stripe.refunds.create({
        payment_intent: externalId,
        amount,
      });

      return {
        externalId: refund.id,
        status: refund.status ?? 'pending',
        amount: refund.amount,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown Stripe error';
      throw new PaymentError(`Failed to create refund: ${message}`);
    }
  }

  async verifyWebhookSignature(
    rawBody: Buffer,
    signature: string,
  ): Promise<WebhookVerificationResult> {
    const stripe = this.getStripe();

    if (!this.webhookSecret) {
      throw new PaymentError('Stripe webhook secret not configured');
    }

    try {
      const event = stripe.webhooks.constructEvent(rawBody, signature, this.webhookSecret);
      const canonicalType = STRIPE_EVENT_MAP.get(event.type) ?? event.type;

      return {
        eventId: event.id,
        eventType: canonicalType,
        data: event.data.object as unknown as Record<string, unknown>,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      throw new PaymentError(`Webhook signature verification failed: ${message}`);
    }
  }
}
