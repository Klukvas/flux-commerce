export interface CreatePaymentIntentParams {
  readonly amount: number;
  readonly currencyCode: string;
  readonly metadata?: Record<string, string>;
}

export interface CreatePaymentIntentResult {
  readonly externalId: string;
  readonly clientSecret: string;
  readonly status: string;
}

export interface CaptureResult {
  readonly externalId: string;
  readonly status: string;
  readonly amount: number;
}

export interface VoidResult {
  readonly externalId: string;
  readonly status: string;
}

export interface CreateRefundResult {
  readonly externalId: string;
  readonly status: string;
  readonly amount: number;
}

export interface WebhookVerificationResult {
  readonly eventId: string;
  readonly eventType: string;
  readonly data: Record<string, unknown>;
}

export interface PaymentProviderAdapter {
  readonly providerName: string;

  createPaymentIntent(params: CreatePaymentIntentParams): Promise<CreatePaymentIntentResult>;
  capturePaymentIntent(externalId: string): Promise<CaptureResult>;
  voidPaymentIntent(externalId: string): Promise<VoidResult>;
  createRefund(externalId: string, amount: number): Promise<CreateRefundResult>;
  verifyWebhookSignature(rawBody: Buffer, signature: string): Promise<WebhookVerificationResult>;
}

export const PAYMENT_PROVIDER_ADAPTERS = Symbol('PAYMENT_PROVIDER_ADAPTERS');
export const PAYMENT_PROVIDER_REGISTRY = Symbol('PAYMENT_PROVIDER_REGISTRY');

export interface PaymentProviderRegistry {
  get(providerName: string): PaymentProviderAdapter;
  has(providerName: string): boolean;
}
