import { PaymentsService } from './payments.service';
import { PrismaService } from '../../../common/database/prisma.service';
import { PaymentError } from '../../../common/errors/payment.error';
import type {
  PaymentProviderAdapter,
  PaymentProviderRegistry,
} from '../adapters/payment-provider.interface';
import { EventOutboxService } from '../../events/services/event-outbox.service';

describe('PaymentsService', () => {
  let service: PaymentsService;
  let prisma: jest.Mocked<PrismaService>;
  let provider: jest.Mocked<PaymentProviderAdapter>;
  let registry: jest.Mocked<PaymentProviderRegistry>;
  let outboxService: jest.Mocked<EventOutboxService>;
  let tx: Record<string, Record<string, jest.Mock>>;

  const mockIntent = {
    id: 'intent-1',
    orderId: 'order-1',
    provider: 'test',
    externalId: 'ext-1',
    status: 'REQUIRES_PAYMENT',
    amount: 5000,
    currencyCode: 'USD',
    clientSecret: 'secret-abc',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockTransaction = {
    id: 'txn-1',
    paymentIntentId: 'intent-1',
    type: 'AUTHORIZATION',
    status: 'PENDING',
    amount: 5000,
    currencyCode: 'USD',
    externalId: 'ext-1',
    createdAt: new Date(),
  };

  const mockRefund = {
    id: 'refund-1',
    orderId: 'order-1',
    paymentTransactionId: 'txn-capture-1',
    amount: 2000,
    currencyCode: 'USD',
    reason: 'customer request',
    status: 'PROCESSED',
    processedAt: new Date(),
    createdAt: new Date(),
  };

  beforeEach(() => {
    tx = {
      paymentIntent: {
        create: jest.fn(),
        update: jest.fn(),
      },
      paymentTransaction: {
        create: jest.fn(),
      },
      refund: {
        create: jest.fn(),
      },
    };

    prisma = {
      $transaction: jest.fn((fn: (client: typeof tx) => Promise<unknown>) => fn(tx)),
      paymentIntent: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      paymentTransaction: {
        create: jest.fn(),
      },
      refund: {
        create: jest.fn(),
        aggregate: jest.fn(),
      },
    } as unknown as jest.Mocked<PrismaService>;

    provider = {
      providerName: 'test',
      createPaymentIntent: jest.fn(),
      capturePaymentIntent: jest.fn(),
      voidPaymentIntent: jest.fn(),
      createRefund: jest.fn(),
    } as unknown as jest.Mocked<PaymentProviderAdapter>;

    registry = {
      get: jest.fn().mockReturnValue(provider),
      has: jest.fn().mockReturnValue(true),
    } as jest.Mocked<PaymentProviderRegistry>;

    outboxService = {
      create: jest.fn().mockResolvedValue({ id: 'outbox-1' }),
    } as unknown as jest.Mocked<EventOutboxService>;

    service = new PaymentsService(prisma, registry, outboxService);
  });

  describe('createIntent', () => {
    it('should call provider.createPaymentIntent, persist intent in DB, and create AUTHORIZATION transaction', async () => {
      (provider.createPaymentIntent as jest.Mock).mockResolvedValue({
        externalId: 'ext-1',
        clientSecret: 'secret-abc',
        status: 'requires_payment_method',
      });
      tx.paymentIntent.create.mockResolvedValue(mockIntent);
      tx.paymentTransaction.create.mockResolvedValue(mockTransaction);

      const result = await service.createIntent('order-1', 5000, 'USD');

      expect(provider.createPaymentIntent).toHaveBeenCalledWith({
        amount: 5000,
        currencyCode: 'USD',
        metadata: { orderId: 'order-1' },
      });

      expect(tx.paymentIntent.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          orderId: 'order-1',
          provider: 'test',
          externalId: 'ext-1',
          status: 'REQUIRES_PAYMENT',
          amount: 5000,
          currencyCode: 'USD',
          clientSecret: 'secret-abc',
        }),
      });

      expect(tx.paymentTransaction.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          paymentIntentId: 'intent-1',
          type: 'AUTHORIZATION',
          status: 'PENDING',
          amount: 5000,
          currencyCode: 'USD',
        }),
      });

      expect(result).toEqual(mockIntent);
    });

    it('should look up provider from registry by name', async () => {
      (provider.createPaymentIntent as jest.Mock).mockResolvedValue({
        externalId: 'ext-1',
        clientSecret: 'secret-abc',
        status: 'requires_payment_method',
      });
      tx.paymentIntent.create.mockResolvedValue(mockIntent);
      tx.paymentTransaction.create.mockResolvedValue(mockTransaction);

      await service.createIntent('order-1', 5000, 'USD', 'monobank');

      expect(registry.get).toHaveBeenCalledWith('monobank');
    });

    it('should default to stripe when provider is not specified', async () => {
      (provider.createPaymentIntent as jest.Mock).mockResolvedValue({
        externalId: 'ext-1',
        clientSecret: 'secret-abc',
        status: 'requires_payment_method',
      });
      tx.paymentIntent.create.mockResolvedValue(mockIntent);
      tx.paymentTransaction.create.mockResolvedValue(mockTransaction);

      await service.createIntent('order-1', 5000, 'USD');

      expect(registry.get).toHaveBeenCalledWith('stripe');
    });

    it('should propagate provider errors', async () => {
      (provider.createPaymentIntent as jest.Mock).mockRejectedValue(new Error('provider down'));

      await expect(service.createIntent('order-1', 5000, 'USD')).rejects.toThrow('provider down');
      expect(tx.paymentIntent.create).not.toHaveBeenCalled();
    });
  });

  describe('captureIntent', () => {
    it('should call provider.capturePaymentIntent, update status to SUCCEEDED, and create CAPTURE transaction', async () => {
      (prisma.paymentIntent.findUnique as jest.Mock).mockResolvedValue(mockIntent);
      (provider.capturePaymentIntent as jest.Mock).mockResolvedValue({
        externalId: 'ext-1',
        status: 'succeeded',
        amount: 5000,
      });
      const succeededIntent = { ...mockIntent, status: 'SUCCEEDED' };
      tx.paymentIntent.update.mockResolvedValue(succeededIntent);
      tx.paymentTransaction.create.mockResolvedValue({
        ...mockTransaction,
        type: 'CAPTURE',
        status: 'SUCCESS',
      });

      const result = await service.captureIntent('intent-1');

      expect(prisma.paymentIntent.findUnique).toHaveBeenCalledWith({ where: { id: 'intent-1' } });
      expect(provider.capturePaymentIntent).toHaveBeenCalledWith('ext-1');
      expect(tx.paymentIntent.update).toHaveBeenCalledWith({
        where: { id: 'intent-1' },
        data: { status: 'SUCCEEDED' },
      });
      expect(tx.paymentTransaction.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          paymentIntentId: 'intent-1',
          type: 'CAPTURE',
          status: 'SUCCESS',
          amount: 5000,
          currencyCode: 'USD',
        }),
      });
      expect(result).toEqual(succeededIntent);
    });

    it('should throw PaymentError when intent is not found', async () => {
      (prisma.paymentIntent.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(service.captureIntent('missing-id')).rejects.toThrow(PaymentError);
      expect(provider.capturePaymentIntent).not.toHaveBeenCalled();
    });

    it('should throw PaymentError when intent has no externalId', async () => {
      (prisma.paymentIntent.findUnique as jest.Mock).mockResolvedValue({
        ...mockIntent,
        externalId: null,
      });

      await expect(service.captureIntent('intent-1')).rejects.toThrow(PaymentError);
      expect(provider.capturePaymentIntent).not.toHaveBeenCalled();
    });

    it('should throw PaymentError when intent status is not REQUIRES_PAYMENT', async () => {
      (prisma.paymentIntent.findUnique as jest.Mock).mockResolvedValue({
        ...mockIntent,
        status: 'SUCCEEDED',
      });

      await expect(service.captureIntent('intent-1')).rejects.toThrow(PaymentError);
      await expect(service.captureIntent('intent-1')).rejects.toThrow(
        'Cannot capture payment intent in status SUCCEEDED, expected REQUIRES_PAYMENT',
      );
      expect(provider.capturePaymentIntent).not.toHaveBeenCalled();
    });
  });

  describe('voidIntent', () => {
    it('should call provider.voidPaymentIntent, update status to CANCELLED, and create VOID transaction', async () => {
      (prisma.paymentIntent.findUnique as jest.Mock).mockResolvedValue(mockIntent);
      (provider.voidPaymentIntent as jest.Mock).mockResolvedValue({
        externalId: 'ext-1',
        status: 'canceled',
      });
      const cancelledIntent = { ...mockIntent, status: 'CANCELLED' };
      tx.paymentIntent.update.mockResolvedValue(cancelledIntent);
      tx.paymentTransaction.create.mockResolvedValue({
        ...mockTransaction,
        type: 'VOID',
        status: 'SUCCESS',
      });

      const result = await service.voidIntent('intent-1');

      expect(provider.voidPaymentIntent).toHaveBeenCalledWith('ext-1');
      expect(tx.paymentIntent.update).toHaveBeenCalledWith({
        where: { id: 'intent-1' },
        data: { status: 'CANCELLED' },
      });
      expect(tx.paymentTransaction.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          paymentIntentId: 'intent-1',
          type: 'VOID',
          status: 'SUCCESS',
          amount: 5000,
          currencyCode: 'USD',
          externalId: 'ext-1',
        }),
      });
      expect(result).toEqual(cancelledIntent);
    });

    it('should throw PaymentError when intent is not found', async () => {
      (prisma.paymentIntent.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(service.voidIntent('missing-id')).rejects.toThrow(PaymentError);
      expect(provider.voidPaymentIntent).not.toHaveBeenCalled();
    });

    it('should throw PaymentError when intent has no externalId', async () => {
      (prisma.paymentIntent.findUnique as jest.Mock).mockResolvedValue({
        ...mockIntent,
        externalId: null,
      });

      await expect(service.voidIntent('intent-1')).rejects.toThrow(PaymentError);
    });

    it('should throw PaymentError when intent status is CANCELLED (terminal)', async () => {
      (prisma.paymentIntent.findUnique as jest.Mock).mockResolvedValue({
        ...mockIntent,
        status: 'CANCELLED',
      });

      await expect(service.voidIntent('intent-1')).rejects.toThrow(PaymentError);
      await expect(service.voidIntent('intent-1')).rejects.toThrow(
        'Cannot void payment intent in terminal status CANCELLED',
      );
      expect(provider.voidPaymentIntent).not.toHaveBeenCalled();
    });

    it('should throw PaymentError when intent status is SUCCEEDED (terminal)', async () => {
      (prisma.paymentIntent.findUnique as jest.Mock).mockResolvedValue({
        ...mockIntent,
        status: 'SUCCEEDED',
      });

      await expect(service.voidIntent('intent-1')).rejects.toThrow(PaymentError);
      await expect(service.voidIntent('intent-1')).rejects.toThrow(
        'Cannot void payment intent in terminal status SUCCEEDED',
      );
      expect(provider.voidPaymentIntent).not.toHaveBeenCalled();
    });
  });

  describe('processRefund', () => {
    const mockCaptureTransaction = {
      id: 'txn-capture-1',
      paymentIntentId: 'intent-1',
      type: 'CAPTURE',
      status: 'SUCCESS',
      amount: 5000,
      currencyCode: 'USD',
      externalId: 'ext-1',
      createdAt: new Date(),
    };

    const mockSucceededIntent = {
      ...mockIntent,
      status: 'SUCCEEDED',
      transactions: [mockCaptureTransaction],
    };

    it('should find succeeded intent, call provider.createRefund, create refund and REFUND transaction', async () => {
      (prisma.paymentIntent.findFirst as jest.Mock).mockResolvedValue(mockSucceededIntent);
      (prisma.refund.aggregate as jest.Mock).mockResolvedValue({ _sum: { amount: 0 } });
      (provider.createRefund as jest.Mock).mockResolvedValue({
        externalId: 'refund-ext-1',
        status: 'succeeded',
        amount: 2000,
      });
      tx.refund.create.mockResolvedValue(mockRefund);
      tx.paymentTransaction.create.mockResolvedValue({
        ...mockTransaction,
        type: 'REFUND',
        status: 'SUCCESS',
        amount: 2000,
      });

      const result = await service.processRefund('order-1', 2000, 'customer request');

      expect(prisma.paymentIntent.findFirst).toHaveBeenCalledWith({
        where: { orderId: 'order-1', status: 'SUCCEEDED' },
        include: { transactions: { where: { type: 'CAPTURE', status: 'SUCCESS' } } },
      });
      expect(prisma.refund.aggregate).toHaveBeenCalledWith({
        where: { orderId: 'order-1', status: 'PROCESSED' },
        _sum: { amount: true },
      });
      expect(provider.createRefund).toHaveBeenCalledWith('ext-1', 2000);
      expect(tx.refund.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          orderId: 'order-1',
          paymentTransactionId: 'txn-capture-1',
          amount: 2000,
          currencyCode: 'USD',
          reason: 'customer request',
          status: 'PROCESSED',
        }),
      });
      expect(tx.paymentTransaction.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          paymentIntentId: 'intent-1',
          type: 'REFUND',
          status: 'SUCCESS',
          amount: 2000,
          currencyCode: 'USD',
        }),
      });
      expect(result).toEqual(mockRefund);
    });

    it('should throw PaymentError when no succeeded intent is found for the order', async () => {
      (prisma.paymentIntent.findFirst as jest.Mock).mockResolvedValue(null);

      await expect(service.processRefund('order-no-payment', 2000)).rejects.toThrow(PaymentError);
      expect(provider.createRefund).not.toHaveBeenCalled();
    });

    it('should throw PaymentError when succeeded intent has no externalId', async () => {
      (prisma.paymentIntent.findFirst as jest.Mock).mockResolvedValue({
        ...mockSucceededIntent,
        externalId: null,
      });

      await expect(service.processRefund('order-1', 2000)).rejects.toThrow(PaymentError);
      expect(provider.createRefund).not.toHaveBeenCalled();
    });

    it('should throw PaymentError when no capture transaction exists', async () => {
      (prisma.paymentIntent.findFirst as jest.Mock).mockResolvedValue({
        ...mockSucceededIntent,
        transactions: [],
      });

      await expect(service.processRefund('order-1', 2000)).rejects.toThrow(PaymentError);
      await expect(service.processRefund('order-1', 2000)).rejects.toThrow(
        'Cannot refund: no capture transaction found',
      );
      expect(provider.createRefund).not.toHaveBeenCalled();
    });

    it('should handle null aggregate sum (no prior refunds) via ?? 0 fallback', async () => {
      (prisma.paymentIntent.findFirst as jest.Mock).mockResolvedValue(mockSucceededIntent);
      (prisma.refund.aggregate as jest.Mock).mockResolvedValue({ _sum: { amount: null } });
      (provider.createRefund as jest.Mock).mockResolvedValue({
        externalId: 'refund-ext-1',
        status: 'succeeded',
        amount: 2000,
      });
      tx.refund.create.mockResolvedValue(mockRefund);
      tx.paymentTransaction.create.mockResolvedValue({
        ...mockTransaction,
        type: 'REFUND',
        status: 'SUCCESS',
        amount: 2000,
      });

      const result = await service.processRefund('order-1', 2000, 'customer request');

      expect(result).toEqual(mockRefund);
      expect(provider.createRefund).toHaveBeenCalledWith('ext-1', 2000);
    });

    it('should throw PaymentError when refund amount exceeds remaining refundable amount', async () => {
      (prisma.paymentIntent.findFirst as jest.Mock).mockResolvedValue(mockSucceededIntent);
      (prisma.refund.aggregate as jest.Mock).mockResolvedValue({ _sum: { amount: 4000 } });

      await expect(service.processRefund('order-1', 2000)).rejects.toThrow(PaymentError);
      await expect(service.processRefund('order-1', 2000)).rejects.toThrow(
        'Refund of 2000 exceeds remaining refundable amount of 1000',
      );
      expect(provider.createRefund).not.toHaveBeenCalled();
    });
  });

  describe('handleWebhookEvent', () => {
    it('should update intent status to SUCCEEDED and create outbox event for payment.succeeded', async () => {
      (prisma.paymentIntent.findUnique as jest.Mock).mockResolvedValue(mockIntent);
      tx.paymentIntent.update.mockResolvedValue({
        ...mockIntent,
        status: 'SUCCEEDED',
      });

      await service.handleWebhookEvent('stripe', 'payment.succeeded', { id: 'ext-1' });

      expect(prisma.paymentIntent.findUnique).toHaveBeenCalledWith({
        where: { provider_externalId: { provider: 'stripe', externalId: 'ext-1' } },
      });
      expect(tx.paymentIntent.update).toHaveBeenCalledWith({
        where: { id: 'intent-1' },
        data: { status: 'SUCCEEDED' },
      });
      expect(outboxService.create).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          eventType: 'payment.captured',
          aggregateType: 'payment',
          aggregateId: 'intent-1',
        }),
      );
    });

    it('should update intent status to FAILED and create outbox event for payment.failed', async () => {
      (prisma.paymentIntent.findUnique as jest.Mock).mockResolvedValue(mockIntent);
      tx.paymentIntent.update.mockResolvedValue({
        ...mockIntent,
        status: 'FAILED',
      });

      await service.handleWebhookEvent('stripe', 'payment.failed', { id: 'ext-1' });

      expect(tx.paymentIntent.update).toHaveBeenCalledWith({
        where: { id: 'intent-1' },
        data: { status: 'FAILED' },
      });
      expect(outboxService.create).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          eventType: 'payment.failed',
          aggregateType: 'payment',
          aggregateId: 'intent-1',
        }),
      );
    });

    it('should do nothing when data has no id field', async () => {
      await service.handleWebhookEvent('stripe', 'payment.succeeded', {});

      expect(prisma.paymentIntent.findUnique).not.toHaveBeenCalled();
    });

    it('should do nothing when no intent is found for the externalId', async () => {
      (prisma.paymentIntent.findUnique as jest.Mock).mockResolvedValue(null);

      await service.handleWebhookEvent('stripe', 'payment.succeeded', { id: 'unknown-ext' });

      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('should update intent status to CANCELLED and create outbox event for payment.reversed', async () => {
      (prisma.paymentIntent.findUnique as jest.Mock).mockResolvedValue(mockIntent);
      tx.paymentIntent.update.mockResolvedValue({
        ...mockIntent,
        status: 'CANCELLED',
      });

      await service.handleWebhookEvent('monobank', 'payment.reversed', { id: 'ext-1' });

      expect(tx.paymentIntent.update).toHaveBeenCalledWith({
        where: { id: 'intent-1' },
        data: { status: 'CANCELLED' },
      });
      expect(outboxService.create).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          eventType: 'payment.reversed',
          aggregateType: 'payment',
          aggregateId: 'intent-1',
        }),
      );
    });

    it('should do nothing for an unrecognized event type', async () => {
      (prisma.paymentIntent.findUnique as jest.Mock).mockResolvedValue(mockIntent);

      await service.handleWebhookEvent('stripe', 'payment_intent.created', { id: 'ext-1' });

      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });

  describe('findIntentByOrderId', () => {
    it('should return the most recent intent with transactions for an order', async () => {
      const intentWithTxns = { ...mockIntent, transactions: [mockTransaction] };
      (prisma.paymentIntent.findFirst as jest.Mock).mockResolvedValue(intentWithTxns);

      const result = await service.findIntentByOrderId('order-1');

      expect(prisma.paymentIntent.findFirst).toHaveBeenCalledWith({
        where: { orderId: 'order-1' },
        include: { transactions: true },
        orderBy: { createdAt: 'desc' },
      });
      expect(result).toEqual(intentWithTxns);
    });

    it('should return null when no intent exists for the order', async () => {
      (prisma.paymentIntent.findFirst as jest.Mock).mockResolvedValue(null);

      const result = await service.findIntentByOrderId('no-such-order');

      expect(result).toBeNull();
    });
  });
});
