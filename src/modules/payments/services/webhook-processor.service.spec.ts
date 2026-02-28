import { WebhookProcessorService } from './webhook-processor.service';
import { PrismaService } from '../../../common/database/prisma.service';
import { PaymentsService } from './payments.service';
import { PaymentError } from '../../../common/errors/payment.error';
import { Prisma } from '@prisma/client';
import type { PaymentProviderAdapter } from '../adapters/payment-provider.interface';

describe('WebhookProcessorService', () => {
  let service: WebhookProcessorService;
  let prisma: jest.Mocked<PrismaService>;
  let payments: jest.Mocked<PaymentsService>;
  let provider: jest.Mocked<PaymentProviderAdapter>;

  const rawBody = Buffer.from('{"id":"evt-1"}');
  const signature = 'sig-abc';

  const mockWebhookEvent = {
    eventId: 'evt-1',
    eventType: 'payment_intent.succeeded',
    data: { id: 'ext-1', amount: 5000 },
  };

  const mockLog = {
    id: 'log-1',
    provider: 'stripe',
    providerEventId: 'evt-1',
    eventType: 'payment_intent.succeeded',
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

    payments = {
      handleWebhookEvent: jest.fn(),
    } as unknown as jest.Mocked<PaymentsService>;

    provider = {
      providerName: 'stripe',
      verifyWebhookSignature: jest.fn(),
    } as unknown as jest.Mocked<PaymentProviderAdapter>;

    service = new WebhookProcessorService(prisma, payments, provider);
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

      expect(provider.verifyWebhookSignature).toHaveBeenCalledWith(rawBody, signature);
      expect(prisma.paymentWebhookLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          provider: 'stripe',
          providerEventId: 'evt-1',
          eventType: 'payment_intent.succeeded',
          payload: mockWebhookEvent.data as Prisma.InputJsonValue,
          status: 'RECEIVED',
        }),
      });
      expect(payments.handleWebhookEvent).toHaveBeenCalledWith(
        'payment_intent.succeeded',
        mockWebhookEvent.data,
      );
      expect(prisma.paymentWebhookLog.update).toHaveBeenCalledWith({
        where: { id: 'log-1' },
        data: expect.objectContaining({ status: 'PROCESSED', processedAt: expect.any(Date) }),
      });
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

    it('should update log to FAILED and throw PaymentError when handleWebhookEvent throws', async () => {
      (provider.verifyWebhookSignature as jest.Mock).mockResolvedValue(mockWebhookEvent);
      (prisma.paymentWebhookLog.create as jest.Mock).mockResolvedValue(mockLog);
      (payments.handleWebhookEvent as jest.Mock).mockRejectedValue(new Error('downstream failure'));
      (prisma.paymentWebhookLog.update as jest.Mock).mockResolvedValue({
        ...mockLog,
        status: 'FAILED',
        errorMessage: 'downstream failure',
      });

      await expect(service.process('stripe', rawBody, signature)).rejects.toThrow(PaymentError);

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
