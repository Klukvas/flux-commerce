import { WebhookProcessorService } from './webhook-processor.service';
import { PrismaService } from '../../../common/database/prisma.service';
import { RedisService } from '../../../common/redis/redis.service';
import { PaymentsService } from './payments.service';
import { PaymentError } from '../../../common/errors/payment.error';
import { Prisma } from '@prisma/client';
import type {
  PaymentProviderAdapter,
  PaymentProviderRegistry,
} from '../adapters/payment-provider.interface';

describe('WebhookProcessorService', () => {
  let service: WebhookProcessorService;
  let prisma: jest.Mocked<PrismaService>;
  let redis: jest.Mocked<RedisService>;
  let payments: jest.Mocked<PaymentsService>;
  let provider: jest.Mocked<PaymentProviderAdapter>;
  let registry: jest.Mocked<PaymentProviderRegistry>;

  const rawBody = Buffer.from('{"id":"evt-1"}');
  const signature = 'sig-abc';

  const mockWebhookEvent = {
    eventId: 'evt-1',
    eventType: 'payment.succeeded',
    data: { id: 'ext-1', amount: 5000 },
  };

  const mockLog = {
    id: 'log-1',
    provider: 'stripe',
    providerEventId: 'evt-1',
    eventType: 'payment.succeeded',
    payload: mockWebhookEvent.data,
    status: 'RECEIVED',
    errorMessage: null,
    processedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    prisma = {
      paymentWebhookLog: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
    } as unknown as jest.Mocked<PrismaService>;

    redis = {
      set: jest.fn().mockResolvedValue('OK'),
      del: jest.fn().mockResolvedValue(1),
    } as unknown as jest.Mocked<RedisService>;

    payments = {
      handleWebhookEvent: jest.fn(),
    } as unknown as jest.Mocked<PaymentsService>;

    provider = {
      providerName: 'stripe',
      verifyWebhookSignature: jest.fn(),
    } as unknown as jest.Mocked<PaymentProviderAdapter>;

    registry = {
      get: jest.fn().mockReturnValue(provider),
      has: jest.fn().mockReturnValue(true),
    } as jest.Mocked<PaymentProviderRegistry>;

    service = new WebhookProcessorService(prisma, redis, payments, registry);
  });

  describe('process', () => {
    it('should verify signature, create webhook log, call handleWebhookEvent, and update log to PROCESSED', async () => {
      (provider.verifyWebhookSignature as jest.Mock).mockResolvedValue(mockWebhookEvent);
      (prisma.paymentWebhookLog.create as jest.Mock).mockResolvedValue(mockLog);
      (payments.handleWebhookEvent as jest.Mock).mockResolvedValue(undefined);
      (prisma.paymentWebhookLog.update as jest.Mock).mockResolvedValue({
        ...mockLog,
        status: 'PROCESSED',
      });

      await service.process('stripe', rawBody, signature);

      expect(registry.get).toHaveBeenCalledWith('stripe');
      expect(provider.verifyWebhookSignature).toHaveBeenCalledWith(rawBody, signature);
      expect(redis.set).toHaveBeenCalledWith(
        'webhook:stripe:evt-1',
        '1',
        'EX',
        86400,
        'NX',
      );
      expect(prisma.paymentWebhookLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          provider: 'stripe',
          providerEventId: 'evt-1',
          eventType: 'payment.succeeded',
          payload: mockWebhookEvent.data as Prisma.InputJsonValue,
          status: 'RECEIVED',
        }),
      });
      expect(payments.handleWebhookEvent).toHaveBeenCalledWith(
        'stripe',
        'payment.succeeded',
        mockWebhookEvent.data,
      );
      expect(prisma.paymentWebhookLog.update).toHaveBeenCalledWith({
        where: { id: 'log-1' },
        data: expect.objectContaining({ status: 'PROCESSED', processedAt: expect.any(Date) }),
      });
    });

    it('should skip processing when Redis dedup cache hits', async () => {
      (provider.verifyWebhookSignature as jest.Mock).mockResolvedValue(mockWebhookEvent);
      (redis.set as jest.Mock).mockResolvedValue(null);

      await service.process('stripe', rawBody, signature);

      expect(prisma.paymentWebhookLog.create).not.toHaveBeenCalled();
      expect(payments.handleWebhookEvent).not.toHaveBeenCalled();
    });

    it('should fall through to DB dedup when Redis fails', async () => {
      (provider.verifyWebhookSignature as jest.Mock).mockResolvedValue(mockWebhookEvent);
      (redis.set as jest.Mock).mockRejectedValue(new Error('Redis down'));
      const p2002Error = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: '5.0.0',
      });
      (prisma.paymentWebhookLog.create as jest.Mock).mockRejectedValue(p2002Error);

      await service.process('stripe', rawBody, signature);

      expect(prisma.paymentWebhookLog.create).toHaveBeenCalled();
      expect(payments.handleWebhookEvent).not.toHaveBeenCalled();
    });

    it('should skip processing when a duplicate webhook event log already exists', async () => {
      (provider.verifyWebhookSignature as jest.Mock).mockResolvedValue(mockWebhookEvent);
      const p2002Error = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: '5.0.0',
      });
      (prisma.paymentWebhookLog.create as jest.Mock).mockRejectedValue(p2002Error);

      await service.process('stripe', rawBody, signature);

      expect(prisma.paymentWebhookLog.create).toHaveBeenCalled();
      expect(payments.handleWebhookEvent).not.toHaveBeenCalled();
      expect(prisma.paymentWebhookLog.update).not.toHaveBeenCalled();
    });

    it('should re-throw non-P2002 errors from webhook log creation', async () => {
      (provider.verifyWebhookSignature as jest.Mock).mockResolvedValue(mockWebhookEvent);
      const genericError = new Error('Database connection lost');
      (prisma.paymentWebhookLog.create as jest.Mock).mockRejectedValue(genericError);

      await expect(service.process('stripe', rawBody, signature)).rejects.toThrow(
        'Database connection lost',
      );

      expect(payments.handleWebhookEvent).not.toHaveBeenCalled();
      expect(prisma.paymentWebhookLog.update).not.toHaveBeenCalled();
    });

    it('should update log to FAILED, remove Redis key, and throw PaymentError when handleWebhookEvent throws', async () => {
      (provider.verifyWebhookSignature as jest.Mock).mockResolvedValue(mockWebhookEvent);
      (prisma.paymentWebhookLog.create as jest.Mock).mockResolvedValue(mockLog);
      (payments.handleWebhookEvent as jest.Mock).mockRejectedValue(new Error('downstream failure'));
      (prisma.paymentWebhookLog.update as jest.Mock).mockResolvedValue({
        ...mockLog,
        status: 'FAILED',
        errorMessage: 'downstream failure',
      });

      await expect(service.process('stripe', rawBody, signature)).rejects.toThrow(PaymentError);

      expect(redis.del).toHaveBeenCalledWith('webhook:stripe:evt-1');
      expect(prisma.paymentWebhookLog.update).toHaveBeenCalledWith({
        where: { id: 'log-1' },
        data: expect.objectContaining({
          status: 'FAILED',
          errorMessage: 'downstream failure',
        }),
      });
    });

    it('should update log to FAILED with "Unknown error" when a non-Error is thrown', async () => {
      (provider.verifyWebhookSignature as jest.Mock).mockResolvedValue(mockWebhookEvent);
      (prisma.paymentWebhookLog.create as jest.Mock).mockResolvedValue(mockLog);
      (payments.handleWebhookEvent as jest.Mock).mockRejectedValue('string error');
      (prisma.paymentWebhookLog.update as jest.Mock).mockResolvedValue({});

      await expect(service.process('stripe', rawBody, signature)).rejects.toThrow(PaymentError);

      expect(prisma.paymentWebhookLog.update).toHaveBeenCalledWith({
        where: { id: 'log-1' },
        data: expect.objectContaining({
          status: 'FAILED',
          errorMessage: 'Unknown error',
        }),
      });
    });

    it('should throw when verifyWebhookSignature rejects (invalid signature)', async () => {
      (provider.verifyWebhookSignature as jest.Mock).mockRejectedValue(
        new Error('invalid signature'),
      );

      await expect(service.process('stripe', rawBody, 'bad-sig')).rejects.toThrow(
        'invalid signature',
      );
      expect(prisma.paymentWebhookLog.create).not.toHaveBeenCalled();
    });
  });
});
