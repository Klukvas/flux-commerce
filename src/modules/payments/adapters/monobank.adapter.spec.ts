import { MonobankAdapter } from './monobank.adapter';
import { AppConfigService } from '../../../common/config/config.service';
import { RedisService } from '../../../common/redis/redis.service';
import { PaymentError } from '../../../common/errors/payment.error';
import { createSign, generateKeyPairSync } from 'node:crypto';

// Generate a test ECDSA key pair
const { privateKey, publicKey } = generateKeyPairSync('ec', {
  namedCurve: 'prime256v1',
});

const publicKeyDer = publicKey.export({ type: 'spki', format: 'der' }).toString('base64');

// Helper to sign a payload
function signPayload(payload: Buffer): string {
  return createSign('SHA256').update(payload).sign(privateKey, 'base64');
}

describe('MonobankAdapter', () => {
  let adapter: MonobankAdapter;
  let config: jest.Mocked<AppConfigService>;
  let redis: jest.Mocked<RedisService>;

  beforeEach(() => {
    jest.clearAllMocks();

    config = {
      get: jest.fn(),
    } as unknown as jest.Mocked<AppConfigService>;

    redis = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue('OK'),
      del: jest.fn().mockResolvedValue(1),
    } as unknown as jest.Mocked<RedisService>;

    adapter = new MonobankAdapter(config, redis);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('providerName', () => {
    it('should be "monobank"', () => {
      expect(adapter.providerName).toBe('monobank');
    });
  });

  describe('getToken (lazy initialization)', () => {
    it('should throw PaymentError when MONOBANK_TOKEN is not configured', async () => {
      config.get.mockReturnValue(undefined as never);

      await expect(
        adapter.createPaymentIntent({ amount: 1000, currencyCode: 'UAH' }),
      ).rejects.toThrow(PaymentError);
      await expect(
        adapter.createPaymentIntent({ amount: 1000, currencyCode: 'UAH' }),
      ).rejects.toThrow('Monobank token not configured');
    });
  });

  describe('createPaymentIntent', () => {
    beforeEach(() => {
      config.get.mockImplementation((key: string) => {
        if (key === 'MONOBANK_TOKEN') return 'test-token';
        if (key === 'MONOBANK_REDIRECT_URL') return 'https://shop.example.com/callback';
        return undefined;
      });
    });

    it('should call Monobank API and return mapped result', async () => {
      const mockResponse = { invoiceId: 'inv_123', pageUrl: 'https://pay.monobank.ua/xxx' };
      jest.spyOn(globalThis, 'fetch').mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockResponse),
      } as Response);

      const result = await adapter.createPaymentIntent({
        amount: 10000,
        currencyCode: 'UAH',
        metadata: { orderId: 'order-1' },
      });

      expect(result).toEqual({
        externalId: 'inv_123',
        clientSecret: 'https://pay.monobank.ua/xxx',
        status: 'created',
      });

      expect(fetch).toHaveBeenCalledWith(
        'https://api.monobank.ua/api/merchant/invoice/create',
        expect.objectContaining({
          method: 'POST',
          body: expect.any(String),
        }),
      );

      const callBody = JSON.parse((fetch as jest.Mock).mock.calls[0][1].body as string);
      expect(callBody.amount).toBe(10000);
      expect(callBody.ccy).toBe(980); // UAH
      expect(callBody.redirectUrl).toBe('https://shop.example.com/callback');
    });

    it('should throw PaymentError when Monobank API returns non-ok response', async () => {
      jest.spyOn(globalThis, 'fetch').mockResolvedValue({
        ok: false,
        status: 400,
        text: () => Promise.resolve('Bad request'),
      } as Response);

      await expect(
        adapter.createPaymentIntent({ amount: 1000, currencyCode: 'UAH' }),
      ).rejects.toThrow(PaymentError);
      await expect(
        adapter.createPaymentIntent({ amount: 1000, currencyCode: 'UAH' }),
      ).rejects.toThrow('Monobank API error (400): Bad request');
    });

    it('should throw PaymentError for unsupported currency', async () => {
      await expect(
        adapter.createPaymentIntent({ amount: 1000, currencyCode: 'JPY' }),
      ).rejects.toThrow(PaymentError);
      await expect(
        adapter.createPaymentIntent({ amount: 1000, currencyCode: 'JPY' }),
      ).rejects.toThrow('Unsupported Monobank currency: JPY');
    });
  });

  describe('capturePaymentIntent', () => {
    beforeEach(() => {
      config.get.mockImplementation((key: string) => {
        if (key === 'MONOBANK_TOKEN') return 'test-token';
        return undefined;
      });
    });

    it('should call finalize endpoint and return result', async () => {
      jest.spyOn(globalThis, 'fetch').mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ status: 'success', amount: 10000 }),
      } as Response);

      const result = await adapter.capturePaymentIntent('inv_123');

      expect(result).toEqual({
        externalId: 'inv_123',
        status: 'success',
        amount: 10000,
      });
    });

    it('should throw PaymentError when finalize fails', async () => {
      jest.spyOn(globalThis, 'fetch').mockResolvedValue({
        ok: false,
        status: 500,
        text: () => Promise.resolve('Internal error'),
      } as Response);

      await expect(adapter.capturePaymentIntent('inv_123')).rejects.toThrow(PaymentError);
    });
  });

  describe('voidPaymentIntent', () => {
    beforeEach(() => {
      config.get.mockImplementation((key: string) => {
        if (key === 'MONOBANK_TOKEN') return 'test-token';
        return undefined;
      });
    });

    it('should call cancel endpoint and return result', async () => {
      jest.spyOn(globalThis, 'fetch').mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ status: 'cancelled' }),
      } as Response);

      const result = await adapter.voidPaymentIntent('inv_123');

      expect(result).toEqual({
        externalId: 'inv_123',
        status: 'cancelled',
      });
    });

    it('should throw PaymentError when cancel fails', async () => {
      jest.spyOn(globalThis, 'fetch').mockResolvedValue({
        ok: false,
        status: 404,
        text: () => Promise.resolve('Not found'),
      } as Response);

      await expect(adapter.voidPaymentIntent('inv_123')).rejects.toThrow(PaymentError);
    });
  });

  describe('createRefund', () => {
    beforeEach(() => {
      config.get.mockImplementation((key: string) => {
        if (key === 'MONOBANK_TOKEN') return 'test-token';
        return undefined;
      });
    });

    it('should call cancel endpoint with amount and return result', async () => {
      jest.spyOn(globalThis, 'fetch').mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ status: 'reversed' }),
      } as Response);

      const result = await adapter.createRefund('inv_123', 5000);

      expect(result).toEqual({
        externalId: 'inv_123',
        status: 'reversed',
        amount: 5000,
      });

      const callBody = JSON.parse((fetch as jest.Mock).mock.calls[0][1].body as string);
      expect(callBody.invoiceId).toBe('inv_123');
      expect(callBody.amount).toBe(5000);
    });

    it('should throw PaymentError when refund fails', async () => {
      jest.spyOn(globalThis, 'fetch').mockResolvedValue({
        ok: false,
        status: 400,
        text: () => Promise.resolve('Already refunded'),
      } as Response);

      await expect(adapter.createRefund('inv_123', 5000)).rejects.toThrow(PaymentError);
    });
  });

  describe('verifyWebhookSignature', () => {
    beforeEach(() => {
      config.get.mockImplementation((key: string) => {
        if (key === 'MONOBANK_TOKEN') return 'test-token';
        return undefined;
      });
    });

    it('should verify a valid ECDSA signature and return canonical event', async () => {
      // Mock the pubkey endpoint
      jest.spyOn(globalThis, 'fetch').mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ key: publicKeyDer }),
      } as Response);

      const payload = Buffer.from(
        JSON.stringify({ invoiceId: 'inv_abc', status: 'success', amount: 10000 }),
      );
      const sig = signPayload(payload);

      const result = await adapter.verifyWebhookSignature(payload, sig);

      expect(result.eventId).toBe('inv_abc');
      expect(result.eventType).toBe('payment.succeeded');
      expect(result.data).toEqual(expect.objectContaining({ id: 'inv_abc', status: 'success' }));
    });

    it('should map failure status to payment.failed', async () => {
      jest.spyOn(globalThis, 'fetch').mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ key: publicKeyDer }),
      } as Response);

      const payload = Buffer.from(
        JSON.stringify({ invoiceId: 'inv_fail', status: 'failure', amount: 5000 }),
      );
      const sig = signPayload(payload);

      const result = await adapter.verifyWebhookSignature(payload, sig);

      expect(result.eventType).toBe('payment.failed');
    });

    it('should map reversed status to payment.reversed', async () => {
      jest.spyOn(globalThis, 'fetch').mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ key: publicKeyDer }),
      } as Response);

      const payload = Buffer.from(
        JSON.stringify({ invoiceId: 'inv_rev', status: 'reversed', amount: 5000 }),
      );
      const sig = signPayload(payload);

      const result = await adapter.verifyWebhookSignature(payload, sig);

      expect(result.eventType).toBe('payment.reversed');
    });

    it('should pass through unmapped status as-is', async () => {
      jest.spyOn(globalThis, 'fetch').mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ key: publicKeyDer }),
      } as Response);

      const payload = Buffer.from(
        JSON.stringify({ invoiceId: 'inv_hold', status: 'hold', amount: 5000 }),
      );
      const sig = signPayload(payload);

      const result = await adapter.verifyWebhookSignature(payload, sig);

      expect(result.eventType).toBe('hold');
    });

    it('should throw PaymentError for invalid signature', async () => {
      jest.spyOn(globalThis, 'fetch').mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ key: publicKeyDer }),
      } as Response);

      const payload = Buffer.from(
        JSON.stringify({ invoiceId: 'inv_bad', status: 'success', amount: 10000 }),
      );

      await expect(adapter.verifyWebhookSignature(payload, 'invalid-signature')).rejects.toThrow(
        PaymentError,
      );
      await expect(adapter.verifyWebhookSignature(payload, 'invalid-signature')).rejects.toThrow(
        'Monobank webhook signature verification failed',
      );
    });

    it('should retry with fresh pubkey on initial verification failure (key rotation)', async () => {
      // First call returns wrong key, second returns correct key
      const { publicKey: wrongPublicKey } = generateKeyPairSync('ec', {
        namedCurve: 'prime256v1',
      });
      const wrongKeyDer = wrongPublicKey.export({ type: 'spki', format: 'der' }).toString('base64');

      // Advance time past rate-limit cooldown between initial fetch and refresh
      let now = 1000000;
      jest.spyOn(Date, 'now').mockImplementation(() => {
        const current = now;
        now += 61_000; // advance 61s each call to bypass 60s cooldown
        return current;
      });

      let callCount = 0;
      jest.spyOn(globalThis, 'fetch').mockImplementation(() => {
        callCount++;
        const key = callCount === 1 ? wrongKeyDer : publicKeyDer;
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ key }),
        } as Response);
      });

      const payload = Buffer.from(
        JSON.stringify({ invoiceId: 'inv_rot', status: 'success', amount: 10000 }),
      );
      const sig = signPayload(payload);

      const result = await adapter.verifyWebhookSignature(payload, sig);

      expect(result.eventId).toBe('inv_rot');
      expect(result.eventType).toBe('payment.succeeded');
      // Should have fetched pubkey twice (initial + retry after clearing Redis cache)
      expect(fetch).toHaveBeenCalledTimes(2);
      expect(redis.del).toHaveBeenCalledWith('monobank:pubkey');
    });

    it('should use cached pubkey from Redis when available', async () => {
      const pem = `-----BEGIN PUBLIC KEY-----\n${publicKeyDer}\n-----END PUBLIC KEY-----`;
      (redis.get as jest.Mock).mockResolvedValue(pem);
      const fetchSpy = jest.spyOn(globalThis, 'fetch');

      const payload = Buffer.from(
        JSON.stringify({ invoiceId: 'inv_cached', status: 'success', amount: 10000 }),
      );
      const sig = signPayload(payload);

      const result = await adapter.verifyWebhookSignature(payload, sig);

      expect(result.eventId).toBe('inv_cached');
      expect(result.eventType).toBe('payment.succeeded');
      // Should NOT have called fetch for pubkey since it was cached
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('should cache fetched pubkey in Redis', async () => {
      jest.spyOn(globalThis, 'fetch').mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ key: publicKeyDer }),
      } as Response);

      const payload = Buffer.from(
        JSON.stringify({ invoiceId: 'inv_store', status: 'success', amount: 10000 }),
      );
      const sig = signPayload(payload);

      await adapter.verifyWebhookSignature(payload, sig);

      expect(redis.set).toHaveBeenCalledWith(
        'monobank:pubkey',
        expect.stringContaining('-----BEGIN PUBLIC KEY-----'),
        'EX',
        3600,
      );
    });
  });
});
