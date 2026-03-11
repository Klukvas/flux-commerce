import { StripeAdapter } from './stripe.adapter';
import { AppConfigService } from '../../../common/config/config.service';
import { PaymentError } from '../../../common/errors/payment.error';

// Mock the Stripe module
jest.mock('stripe', () => {
  const mockPaymentIntents = {
    create: jest.fn(),
    capture: jest.fn(),
    cancel: jest.fn(),
  };
  const mockRefunds = {
    create: jest.fn(),
  };
  const mockWebhooks = {
    constructEvent: jest.fn(),
  };

  const StripeMock = jest.fn().mockImplementation(() => ({
    paymentIntents: mockPaymentIntents,
    refunds: mockRefunds,
    webhooks: mockWebhooks,
  }));

  return {
    __esModule: true,
    default: StripeMock,
    _mockPaymentIntents: mockPaymentIntents,
    _mockRefunds: mockRefunds,
    _mockWebhooks: mockWebhooks,
  };
});

// eslint-disable-next-line @typescript-eslint/no-require-imports
const stripeMocks = require('stripe');

describe('StripeAdapter', () => {
  let adapter: StripeAdapter;
  let config: jest.Mocked<AppConfigService>;

  beforeEach(() => {
    jest.clearAllMocks();

    config = {
      get: jest.fn(),
    } as unknown as jest.Mocked<AppConfigService>;

    adapter = new StripeAdapter(config);
  });

  describe('providerName', () => {
    it('should be "stripe"', () => {
      expect(adapter.providerName).toBe('stripe');
    });
  });

  describe('getStripe (lazy initialization)', () => {
    it('should throw PaymentError when STRIPE_SECRET_KEY is not configured', async () => {
      config.get.mockReturnValue(undefined as never);

      await expect(
        adapter.createPaymentIntent({ amount: 1000, currencyCode: 'USD' }),
      ).rejects.toThrow(PaymentError);
      await expect(
        adapter.createPaymentIntent({ amount: 1000, currencyCode: 'USD' }),
      ).rejects.toThrow('Stripe secret key not configured');
    });

    it('should throw PaymentError when STRIPE_WEBHOOK_SECRET is not configured', async () => {
      config.get.mockImplementation((key: string) => {
        if (key === 'STRIPE_SECRET_KEY') return 'sk_test_123';
        return undefined;
      });

      // Use a fresh adapter for this test since getStripe() caches the Stripe instance
      // even before the webhook secret check throws
      const freshAdapter = new StripeAdapter(config);

      await expect(
        freshAdapter.createPaymentIntent({ amount: 1000, currencyCode: 'USD' }),
      ).rejects.toThrow(PaymentError);
    });

    it('should reuse cached stripe instance on subsequent calls', async () => {
      config.get.mockImplementation((key: string) => {
        if (key === 'STRIPE_SECRET_KEY') return 'sk_test_123';
        if (key === 'STRIPE_WEBHOOK_SECRET') return 'whsec_test';
        return undefined;
      });

      stripeMocks._mockPaymentIntents.create.mockResolvedValue({
        id: 'pi_1',
        client_secret: 'cs_1',
        status: 'requires_payment_method',
      });

      await adapter.createPaymentIntent({ amount: 1000, currencyCode: 'USD' });
      await adapter.createPaymentIntent({ amount: 2000, currencyCode: 'EUR' });

      // Stripe constructor should only be called once
      expect(stripeMocks.default).toHaveBeenCalledTimes(1);
    });
  });

  describe('createPaymentIntent', () => {
    beforeEach(() => {
      config.get.mockImplementation((key: string) => {
        if (key === 'STRIPE_SECRET_KEY') return 'sk_test_123';
        if (key === 'STRIPE_WEBHOOK_SECRET') return 'whsec_test';
        return undefined;
      });
    });

    it('should call stripe.paymentIntents.create and return mapped result', async () => {
      stripeMocks._mockPaymentIntents.create.mockResolvedValue({
        id: 'pi_abc123',
        client_secret: 'cs_secret',
        status: 'requires_payment_method',
      });

      const result = await adapter.createPaymentIntent({
        amount: 5000,
        currencyCode: 'USD',
        metadata: { orderId: 'order-1' },
      });

      expect(stripeMocks._mockPaymentIntents.create).toHaveBeenCalledWith({
        amount: 5000,
        currency: 'usd',
        metadata: { orderId: 'order-1' },
        automatic_payment_methods: { enabled: true },
      });
      expect(result).toEqual({
        externalId: 'pi_abc123',
        clientSecret: 'cs_secret',
        status: 'requires_payment_method',
      });
    });

    it('should return empty string for clientSecret when client_secret is null', async () => {
      stripeMocks._mockPaymentIntents.create.mockResolvedValue({
        id: 'pi_null_secret',
        client_secret: null,
        status: 'requires_payment_method',
      });

      const result = await adapter.createPaymentIntent({
        amount: 1000,
        currencyCode: 'EUR',
      });

      expect(result.clientSecret).toBe('');
    });

    it('should throw PaymentError when stripe API fails with Error', async () => {
      stripeMocks._mockPaymentIntents.create.mockRejectedValue(new Error('Card declined'));

      await expect(
        adapter.createPaymentIntent({ amount: 1000, currencyCode: 'USD' }),
      ).rejects.toThrow(PaymentError);
      await expect(
        adapter.createPaymentIntent({ amount: 1000, currencyCode: 'USD' }),
      ).rejects.toThrow('Failed to create payment intent: Card declined');
    });

    it('should throw PaymentError with "Unknown Stripe error" when non-Error is thrown', async () => {
      stripeMocks._mockPaymentIntents.create.mockRejectedValue('string error');

      await expect(
        adapter.createPaymentIntent({ amount: 1000, currencyCode: 'USD' }),
      ).rejects.toThrow('Failed to create payment intent: Unknown Stripe error');
    });
  });

  describe('capturePaymentIntent', () => {
    beforeEach(() => {
      config.get.mockImplementation((key: string) => {
        if (key === 'STRIPE_SECRET_KEY') return 'sk_test_123';
        if (key === 'STRIPE_WEBHOOK_SECRET') return 'whsec_test';
        return undefined;
      });
    });

    it('should call stripe.paymentIntents.capture and return mapped result', async () => {
      stripeMocks._mockPaymentIntents.capture.mockResolvedValue({
        id: 'pi_cap1',
        status: 'succeeded',
        amount: 5000,
      });

      const result = await adapter.capturePaymentIntent('pi_cap1');

      expect(stripeMocks._mockPaymentIntents.capture).toHaveBeenCalledWith('pi_cap1');
      expect(result).toEqual({
        externalId: 'pi_cap1',
        status: 'succeeded',
        amount: 5000,
      });
    });

    it('should throw PaymentError when capture fails with Error', async () => {
      stripeMocks._mockPaymentIntents.capture.mockRejectedValue(new Error('Cannot capture'));

      await expect(adapter.capturePaymentIntent('pi_x')).rejects.toThrow(PaymentError);
      await expect(adapter.capturePaymentIntent('pi_x')).rejects.toThrow(
        'Failed to capture payment intent: Cannot capture',
      );
    });

    it('should throw PaymentError with "Unknown Stripe error" when non-Error is thrown', async () => {
      stripeMocks._mockPaymentIntents.capture.mockRejectedValue(42);

      await expect(adapter.capturePaymentIntent('pi_x')).rejects.toThrow(
        'Failed to capture payment intent: Unknown Stripe error',
      );
    });
  });

  describe('voidPaymentIntent', () => {
    beforeEach(() => {
      config.get.mockImplementation((key: string) => {
        if (key === 'STRIPE_SECRET_KEY') return 'sk_test_123';
        if (key === 'STRIPE_WEBHOOK_SECRET') return 'whsec_test';
        return undefined;
      });
    });

    it('should call stripe.paymentIntents.cancel and return mapped result', async () => {
      stripeMocks._mockPaymentIntents.cancel.mockResolvedValue({
        id: 'pi_void1',
        status: 'canceled',
      });

      const result = await adapter.voidPaymentIntent('pi_void1');

      expect(stripeMocks._mockPaymentIntents.cancel).toHaveBeenCalledWith('pi_void1');
      expect(result).toEqual({
        externalId: 'pi_void1',
        status: 'canceled',
      });
    });

    it('should throw PaymentError when void fails with Error', async () => {
      stripeMocks._mockPaymentIntents.cancel.mockRejectedValue(new Error('Already captured'));

      await expect(adapter.voidPaymentIntent('pi_x')).rejects.toThrow(PaymentError);
      await expect(adapter.voidPaymentIntent('pi_x')).rejects.toThrow(
        'Failed to void payment intent: Already captured',
      );
    });

    it('should throw PaymentError with "Unknown Stripe error" when non-Error is thrown', async () => {
      stripeMocks._mockPaymentIntents.cancel.mockRejectedValue(null);

      await expect(adapter.voidPaymentIntent('pi_x')).rejects.toThrow(
        'Failed to void payment intent: Unknown Stripe error',
      );
    });
  });

  describe('createRefund', () => {
    beforeEach(() => {
      config.get.mockImplementation((key: string) => {
        if (key === 'STRIPE_SECRET_KEY') return 'sk_test_123';
        if (key === 'STRIPE_WEBHOOK_SECRET') return 'whsec_test';
        return undefined;
      });
    });

    it('should call stripe.refunds.create and return mapped result', async () => {
      stripeMocks._mockRefunds.create.mockResolvedValue({
        id: 're_abc',
        status: 'succeeded',
        amount: 2000,
      });

      const result = await adapter.createRefund('pi_abc', 2000);

      expect(stripeMocks._mockRefunds.create).toHaveBeenCalledWith({
        payment_intent: 'pi_abc',
        amount: 2000,
      });
      expect(result).toEqual({
        externalId: 're_abc',
        status: 'succeeded',
        amount: 2000,
      });
    });

    it('should default status to "pending" when refund.status is null', async () => {
      stripeMocks._mockRefunds.create.mockResolvedValue({
        id: 're_pending',
        status: null,
        amount: 1000,
      });

      const result = await adapter.createRefund('pi_abc', 1000);

      expect(result.status).toBe('pending');
    });

    it('should throw PaymentError when refund fails with Error', async () => {
      stripeMocks._mockRefunds.create.mockRejectedValue(new Error('Charge already refunded'));

      await expect(adapter.createRefund('pi_x', 500)).rejects.toThrow(PaymentError);
      await expect(adapter.createRefund('pi_x', 500)).rejects.toThrow(
        'Failed to create refund: Charge already refunded',
      );
    });

    it('should throw PaymentError with "Unknown Stripe error" when non-Error is thrown', async () => {
      stripeMocks._mockRefunds.create.mockRejectedValue(undefined);

      await expect(adapter.createRefund('pi_x', 500)).rejects.toThrow(
        'Failed to create refund: Unknown Stripe error',
      );
    });
  });

  describe('verifyWebhookSignature', () => {
    beforeEach(() => {
      config.get.mockImplementation((key: string) => {
        if (key === 'STRIPE_SECRET_KEY') return 'sk_test_123';
        if (key === 'STRIPE_WEBHOOK_SECRET') return 'whsec_test';
        return undefined;
      });
    });

    it('should verify the signature and return the event data', async () => {
      const mockEvent = {
        id: 'evt_123',
        type: 'payment_intent.succeeded',
        data: { object: { id: 'pi_abc', amount: 5000 } },
      };
      stripeMocks._mockWebhooks.constructEvent.mockReturnValue(mockEvent);

      const rawBody = Buffer.from('body');
      const result = await adapter.verifyWebhookSignature(rawBody, 'sig_abc');

      expect(stripeMocks._mockWebhooks.constructEvent).toHaveBeenCalledWith(
        rawBody,
        'sig_abc',
        'whsec_test',
      );
      expect(result).toEqual({
        eventId: 'evt_123',
        eventType: 'payment.succeeded',
        data: { id: 'pi_abc', amount: 5000 },
      });
    });

    it('should map payment_intent.payment_failed to payment.failed', async () => {
      const mockEvent = {
        id: 'evt_456',
        type: 'payment_intent.payment_failed',
        data: { object: { id: 'pi_abc', amount: 5000 } },
      };
      stripeMocks._mockWebhooks.constructEvent.mockReturnValue(mockEvent);

      const result = await adapter.verifyWebhookSignature(Buffer.from('body'), 'sig_abc');

      expect(result.eventType).toBe('payment.failed');
    });

    it('should pass through unmapped event types as-is', async () => {
      const mockEvent = {
        id: 'evt_789',
        type: 'charge.refunded',
        data: { object: { id: 'ch_abc' } },
      };
      stripeMocks._mockWebhooks.constructEvent.mockReturnValue(mockEvent);

      const result = await adapter.verifyWebhookSignature(Buffer.from('body'), 'sig_abc');

      expect(result.eventType).toBe('charge.refunded');
    });

    it('should throw PaymentError when signature verification fails with Error', async () => {
      stripeMocks._mockWebhooks.constructEvent.mockImplementation(() => {
        throw new Error('Signature mismatch');
      });

      await expect(adapter.verifyWebhookSignature(Buffer.from('body'), 'bad_sig')).rejects.toThrow(
        PaymentError,
      );
      await expect(adapter.verifyWebhookSignature(Buffer.from('body'), 'bad_sig')).rejects.toThrow(
        'Webhook signature verification failed: Signature mismatch',
      );
    });

    it('should throw PaymentError with "Unknown error" when non-Error is thrown during verification', async () => {
      stripeMocks._mockWebhooks.constructEvent.mockImplementation(() => {
        throw 'string error';
      });

      await expect(adapter.verifyWebhookSignature(Buffer.from('body'), 'sig')).rejects.toThrow(
        'Webhook signature verification failed: Unknown error',
      );
    });

    it('should throw PaymentError when webhookSecret is undefined after stripe is initialized', async () => {
      // Initialize the adapter normally first
      stripeMocks._mockPaymentIntents.create.mockResolvedValue({
        id: 'pi_1',
        client_secret: 'cs_1',
        status: 'requires_payment_method',
      });
      await adapter.createPaymentIntent({ amount: 100, currencyCode: 'USD' });

      // Simulate webhookSecret being cleared (defensive guard)
      (adapter as unknown as { webhookSecret: string | undefined }).webhookSecret = undefined;

      await expect(adapter.verifyWebhookSignature(Buffer.from('body'), 'sig')).rejects.toThrow(
        PaymentError,
      );
      await expect(adapter.verifyWebhookSignature(Buffer.from('body'), 'sig')).rejects.toThrow(
        'Stripe webhook secret not configured',
      );
    });

    it('should throw PaymentError when webhookSecret is not configured (via getStripe)', async () => {
      const configNoWebhook = {
        get: jest.fn().mockImplementation((key: string) => {
          if (key === 'STRIPE_SECRET_KEY') return 'sk_test_123';
          return undefined;
        }),
      } as unknown as jest.Mocked<AppConfigService>;

      const adapterNoWebhook = new StripeAdapter(configNoWebhook);

      await expect(
        adapterNoWebhook.verifyWebhookSignature(Buffer.from('body'), 'sig'),
      ).rejects.toThrow('Stripe webhook secret not configured');
    });
  });
});
