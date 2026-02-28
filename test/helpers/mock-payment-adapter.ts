import type {
  PaymentProviderAdapter,
  CreatePaymentIntentParams,
  CreatePaymentIntentResult,
  CaptureResult,
  VoidResult,
  CreateRefundResult,
  WebhookVerificationResult,
} from '../../src/modules/payments/adapters/payment-provider.interface.js';

let counter = 0;

export class MockPaymentAdapter implements PaymentProviderAdapter {
  readonly providerName = 'mock';

  async createPaymentIntent(params: CreatePaymentIntentParams): Promise<CreatePaymentIntentResult> {
    counter += 1;
    return {
      externalId: `pi_mock_${counter}`,
      clientSecret: `cs_mock_${counter}`,
      status: 'requires_payment',
    };
  }

  async capturePaymentIntent(externalId: string): Promise<CaptureResult> {
    return {
      externalId,
      status: 'succeeded',
      amount: 0,
    };
  }

  async voidPaymentIntent(externalId: string): Promise<VoidResult> {
    return {
      externalId,
      status: 'canceled',
    };
  }

  async createRefund(externalId: string, amount: number): Promise<CreateRefundResult> {
    return {
      externalId: `re_mock_${++counter}`,
      status: 'succeeded',
      amount,
    };
  }

  async verifyWebhookSignature(rawBody: Buffer, signature: string): Promise<WebhookVerificationResult> {
    return {
      eventId: `evt_mock_${++counter}`,
      eventType: 'payment_intent.succeeded',
      data: { mock: true },
    };
  }
}
