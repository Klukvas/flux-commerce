import { Injectable, Logger } from '@nestjs/common';
import { createVerify } from 'node:crypto';
import { AppConfigService } from '../../../common/config/config.service.js';
import { RedisService } from '../../../common/redis/redis.service.js';
import { PaymentError } from '../../../common/errors/payment.error.js';
import { toMonobankCurrency } from './monobank-currency.util.js';
import type {
  PaymentProviderAdapter,
  CreatePaymentIntentParams,
  CreatePaymentIntentResult,
  CaptureResult,
  VoidResult,
  CreateRefundResult,
  WebhookVerificationResult,
} from './payment-provider.interface.js';

const MONOBANK_API = 'https://api.monobank.ua';
const PUBKEY_CACHE_KEY = 'monobank:pubkey';
const PUBKEY_TTL_SECONDS = 3600;
const PUBKEY_REFRESH_COOLDOWN_MS = 60_000;

const STATUS_EVENT_MAP: ReadonlyMap<string, string> = new Map([
  ['success', 'payment.succeeded'],
  ['failure', 'payment.failed'],
  ['reversed', 'payment.reversed'],
]);

@Injectable()
export class MonobankAdapter implements PaymentProviderAdapter {
  readonly providerName = 'monobank';
  private readonly logger = new Logger(MonobankAdapter.name);
  private token: string | undefined;
  private pubkeyPromise: Promise<string> | null = null;
  private lastPubkeyRefresh = 0;

  constructor(
    private readonly config: AppConfigService,
    private readonly redis: RedisService,
  ) {}

  private getToken(): string {
    if (this.token) return this.token;

    const token = this.config.get('MONOBANK_TOKEN');
    if (!token) {
      throw new PaymentError('Monobank token not configured');
    }
    this.token = token;
    return token;
  }

  private async apiRequest<T>(
    method: 'GET' | 'POST',
    path: string,
    body?: Record<string, unknown>,
  ): Promise<T> {
    const url = `${MONOBANK_API}${path}`;
    const headers: Record<string, string> = {
      'X-Token': this.getToken(),
    };

    const timeoutMs = this.config.get('WEBHOOK_TIMEOUT_MS') ?? 5000;
    const init: RequestInit = {
      method,
      headers,
      signal: AbortSignal.timeout(timeoutMs),
    };
    if (body) {
      headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(body);
    }

    const response = await fetch(url, init);
    if (!response.ok) {
      const text = await response.text().catch(() => 'Unknown error');
      throw new PaymentError(`Monobank API error (${response.status}): ${text}`);
    }

    return response.json() as Promise<T>;
  }

  async createPaymentIntent(params: CreatePaymentIntentParams): Promise<CreatePaymentIntentResult> {
    const ccy = toMonobankCurrency(params.currencyCode);
    const redirectUrl = this.config.get('MONOBANK_REDIRECT_URL');

    const body: Record<string, unknown> = {
      amount: params.amount,
      ccy,
      merchantPaymInfo: {
        reference: params.metadata?.orderId,
        destination: `Order ${params.metadata?.orderId ?? 'payment'}`,
      },
    };

    if (redirectUrl) {
      body.redirectUrl = redirectUrl;
    }

    try {
      const result = await this.apiRequest<{ invoiceId: string; pageUrl: string }>(
        'POST',
        '/api/merchant/invoice/create',
        body,
      );

      this.logger.log(`Created Monobank invoice ${result.invoiceId}`);

      return {
        externalId: result.invoiceId,
        clientSecret: result.pageUrl,
        status: 'created',
      };
    } catch (error) {
      if (error instanceof PaymentError) throw error;
      const message = error instanceof Error ? error.message : 'Unknown Monobank error';
      throw new PaymentError(`Failed to create Monobank invoice: ${message}`);
    }
  }

  async capturePaymentIntent(externalId: string): Promise<CaptureResult> {
    try {
      const result = await this.apiRequest<{ status: string; amount: number }>(
        'POST',
        '/api/merchant/invoice/finalize',
        { invoiceId: externalId },
      );

      return {
        externalId,
        status: result.status,
        amount: result.amount,
      };
    } catch (error) {
      if (error instanceof PaymentError) throw error;
      const message = error instanceof Error ? error.message : 'Unknown Monobank error';
      throw new PaymentError(`Failed to capture Monobank invoice: ${message}`);
    }
  }

  async voidPaymentIntent(externalId: string): Promise<VoidResult> {
    try {
      await this.apiRequest<{ status: string }>('POST', '/api/merchant/invoice/cancel', {
        invoiceId: externalId,
      });

      return {
        externalId,
        status: 'cancelled',
      };
    } catch (error) {
      if (error instanceof PaymentError) throw error;
      const message = error instanceof Error ? error.message : 'Unknown Monobank error';
      throw new PaymentError(`Failed to void Monobank invoice: ${message}`);
    }
  }

  async createRefund(externalId: string, amount: number): Promise<CreateRefundResult> {
    try {
      const result = await this.apiRequest<{ status: string }>(
        'POST',
        '/api/merchant/invoice/cancel',
        { invoiceId: externalId, amount },
      );

      return {
        externalId,
        status: result.status,
        amount,
      };
    } catch (error) {
      if (error instanceof PaymentError) throw error;
      const message = error instanceof Error ? error.message : 'Unknown Monobank error';
      throw new PaymentError(`Failed to create Monobank refund: ${message}`);
    }
  }

  async verifyWebhookSignature(
    rawBody: Buffer,
    signature: string,
  ): Promise<WebhookVerificationResult> {
    const pubkey = await this.getPubkey();

    const isValid = createVerify('SHA256').update(rawBody).verify(pubkey, signature, 'base64');

    if (!isValid) {
      const freshPubkey = await this.refreshPubkey();
      if (freshPubkey) {
        const retryValid = createVerify('SHA256')
          .update(rawBody)
          .verify(freshPubkey, signature, 'base64');

        if (!retryValid) {
          throw new PaymentError('Monobank webhook signature verification failed');
        }
      } else {
        throw new PaymentError('Monobank webhook signature verification failed');
      }
    }

    const raw = JSON.parse(rawBody.toString('utf8')) as Record<string, unknown>;
    if (typeof raw.invoiceId !== 'string' || typeof raw.status !== 'string') {
      throw new PaymentError('Monobank webhook payload missing required fields');
    }
    const payload = raw as { invoiceId: string; status: string; amount?: number };

    const eventType = STATUS_EVENT_MAP.get(payload.status) ?? payload.status;

    if (!STATUS_EVENT_MAP.has(payload.status)) {
      this.logger.warn(`Unmapped Monobank status: ${payload.status}`);
    }

    return {
      eventId: payload.invoiceId,
      eventType,
      data: { id: payload.invoiceId, ...payload },
    };
  }

  private async getPubkey(): Promise<string> {
    // Try Redis cache first
    const cached = await this.redis.get(PUBKEY_CACHE_KEY).catch(() => null);
    if (cached) return cached;

    // Coalesce concurrent requests
    if (!this.pubkeyPromise) {
      this.pubkeyPromise = this.fetchAndCachePubkey();
    }
    try {
      return await this.pubkeyPromise;
    } finally {
      this.pubkeyPromise = null;
    }
  }

  private async refreshPubkey(): Promise<string | null> {
    const now = Date.now();
    if (now - this.lastPubkeyRefresh < PUBKEY_REFRESH_COOLDOWN_MS) {
      this.logger.warn('Pubkey refresh rate-limited, skipping');
      return null;
    }
    this.lastPubkeyRefresh = now;

    // Clear Redis cache and fetch fresh
    await this.redis.del(PUBKEY_CACHE_KEY).catch(() => {});
    this.pubkeyPromise = null;

    return this.fetchAndCachePubkey();
  }

  private async fetchAndCachePubkey(): Promise<string> {
    try {
      const result = await this.apiRequest<{ key: string }>('GET', '/api/merchant/pubkey');
      const pem = `-----BEGIN PUBLIC KEY-----\n${result.key}\n-----END PUBLIC KEY-----`;

      await this.redis.set(PUBKEY_CACHE_KEY, pem, 'EX', PUBKEY_TTL_SECONDS).catch(() => {});
      this.lastPubkeyRefresh = Date.now();

      return pem;
    } catch (error) {
      if (error instanceof PaymentError) throw error;
      const message = error instanceof Error ? error.message : 'Unknown error';
      throw new PaymentError(`Failed to fetch Monobank public key: ${message}`);
    }
  }
}
