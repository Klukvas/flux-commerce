import { createHmac } from 'node:crypto';
import { WebhookDeliveryService } from './webhook-delivery.service';
import { PrismaService } from '../../../common/database/prisma.service';
import { AppConfigService } from '../../../common/config/config.service';
import { WebhookSubscriptionService } from './webhook-subscription.service';

describe('WebhookDeliveryService', () => {
  let service: WebhookDeliveryService;
  let prisma: jest.Mocked<PrismaService>;
  let config: jest.Mocked<AppConfigService>;
  let subscriptionService: jest.Mocked<WebhookSubscriptionService>;
  let webhookQueue: { add: jest.Mock };

  const mockEvent = {
    id: 'outbox-1',
    aggregateType: 'order',
    aggregateId: 'order-1',
    eventType: 'order.placed',
    eventVersion: 1,
    payload: { orderNumber: 'ORD-001' },
    status: 'PROCESSING',
    attempts: 0,
    lastError: null,
    publishedAt: null,
    createdAt: new Date('2026-02-28T10:00:00Z'),
    updatedAt: new Date('2026-02-28T10:00:00Z'),
  };

  const mockSubscription = {
    id: 'sub-1',
    url: 'https://example.com/webhook',
    eventTypes: ['order.placed'],
    secretEncrypted: Buffer.from('encrypted'),
    description: 'Test',
    headers: null,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockDelivery = {
    id: 'del-1',
    webhookSubscriptionId: 'sub-1',
    eventOutboxId: 'outbox-1',
    status: 'PENDING',
    requestBody: {},
    httpStatusCode: null,
    responseBody: null,
    lastError: null,
    attempts: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    prisma = {
      webhookDelivery: {
        create: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        findMany: jest.fn(),
      },
    } as unknown as jest.Mocked<PrismaService>;

    config = {
      get: jest.fn((key: string) => {
        if (key === 'WEBHOOK_TIMEOUT_MS') return 5000;
        if (key === 'WEBHOOK_MAX_ATTEMPTS') return 3;
        return undefined;
      }),
    } as unknown as jest.Mocked<AppConfigService>;

    subscriptionService = {
      findActiveByEventType: jest.fn(),
      decryptSecret: jest.fn(),
    } as unknown as jest.Mocked<WebhookSubscriptionService>;

    webhookQueue = {
      add: jest.fn(),
    };

    service = new WebhookDeliveryService(prisma, config, subscriptionService, webhookQueue as any);
  });

  describe('sign', () => {
    it('should create correct HMAC-SHA256 signature', () => {
      const timestamp = '1709123456';
      const body = '{"test":"data"}';
      const secret = 'my-secret-key';

      const result = service.sign(timestamp, body, secret);

      const expected = createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex');

      expect(result).toBe(`sha256=${expected}`);
    });
  });

  describe('buildPayload', () => {
    it('should return correct WebhookPayloadEnvelope shape', () => {
      const result = service.buildPayload(mockEvent as any);

      expect(result).toEqual({
        id: 'outbox-1',
        type: 'order.placed',
        version: 1,
        occurredAt: '2026-02-28T10:00:00.000Z',
        aggregate: {
          type: 'order',
          id: 'order-1',
        },
        data: { orderNumber: 'ORD-001' },
      });
    });
  });

  describe('fanOut', () => {
    it('should create delivery rows and enqueue jobs for matching subscriptions', async () => {
      (subscriptionService.findActiveByEventType as jest.Mock).mockResolvedValue([
        mockSubscription,
      ]);
      (prisma.webhookDelivery.create as jest.Mock).mockResolvedValue(mockDelivery);

      await service.fanOut(mockEvent as any);

      expect(subscriptionService.findActiveByEventType).toHaveBeenCalledWith('order.placed');
      expect(prisma.webhookDelivery.create).toHaveBeenCalledWith({
        data: {
          webhookSubscriptionId: 'sub-1',
          eventOutboxId: 'outbox-1',
          status: 'PENDING',
          requestBody: expect.objectContaining({
            id: 'outbox-1',
            type: 'order.placed',
          }),
        },
      });
      expect(webhookQueue.add).toHaveBeenCalledWith(
        'deliver',
        { deliveryId: 'del-1' },
        {
          attempts: 3,
          backoff: { type: 'exponential', delay: 1000 },
        },
      );
    });

    it('should create deliveries for multiple subscriptions', async () => {
      const sub2 = { ...mockSubscription, id: 'sub-2', url: 'https://other.com/hook' };
      (subscriptionService.findActiveByEventType as jest.Mock).mockResolvedValue([
        mockSubscription,
        sub2,
      ]);
      (prisma.webhookDelivery.create as jest.Mock)
        .mockResolvedValueOnce(mockDelivery)
        .mockResolvedValueOnce({ ...mockDelivery, id: 'del-2' });

      await service.fanOut(mockEvent as any);

      expect(prisma.webhookDelivery.create).toHaveBeenCalledTimes(2);
      expect(webhookQueue.add).toHaveBeenCalledTimes(2);
    });

    it('should do nothing when no subscriptions match', async () => {
      (subscriptionService.findActiveByEventType as jest.Mock).mockResolvedValue([]);

      await service.fanOut(mockEvent as any);

      expect(prisma.webhookDelivery.create).not.toHaveBeenCalled();
      expect(webhookQueue.add).not.toHaveBeenCalled();
    });
  });

  describe('deliver', () => {
    const deliveryWithSubscription = {
      ...mockDelivery,
      requestBody: { test: 'data' },
      webhookSubscription: mockSubscription,
    };

    beforeEach(() => {
      (subscriptionService.decryptSecret as jest.Mock).mockReturnValue('plain-secret');
    });

    it('should return early when delivery is not found', async () => {
      (prisma.webhookDelivery.findUnique as jest.Mock).mockResolvedValue(null);

      await service.deliver('missing-id');

      expect(prisma.webhookDelivery.update).not.toHaveBeenCalled();
    });

    it('should send webhook and mark as SUCCEEDED on 200 response', async () => {
      (prisma.webhookDelivery.findUnique as jest.Mock).mockResolvedValue(deliveryWithSubscription);
      (prisma.webhookDelivery.update as jest.Mock).mockResolvedValue({});

      const mockResponse = {
        ok: true,
        status: 200,
        text: jest.fn().mockResolvedValue('OK'),
      };
      jest.spyOn(globalThis, 'fetch').mockResolvedValue(mockResponse as unknown as Response);

      await service.deliver('del-1');

      expect(prisma.webhookDelivery.update).toHaveBeenCalledWith({
        where: { id: 'del-1' },
        data: { status: 'SENDING', attempts: { increment: 1 } },
      });
      expect(prisma.webhookDelivery.update).toHaveBeenCalledWith({
        where: { id: 'del-1' },
        data: {
          status: 'SUCCEEDED',
          httpStatusCode: 200,
          responseBody: 'OK',
        },
      });

      (globalThis.fetch as jest.Mock).mockRestore();
    });

    it('should merge custom headers from subscription', async () => {
      const subWithHeaders = {
        ...mockSubscription,
        headers: { 'X-Custom': 'value' },
      };
      const deliveryWithHeaders = {
        ...mockDelivery,
        requestBody: { test: 'data' },
        webhookSubscription: subWithHeaders,
      };
      (prisma.webhookDelivery.findUnique as jest.Mock).mockResolvedValue(deliveryWithHeaders);
      (prisma.webhookDelivery.update as jest.Mock).mockResolvedValue({});

      const mockResponse = {
        ok: true,
        status: 200,
        text: jest.fn().mockResolvedValue('OK'),
      };
      jest.spyOn(globalThis, 'fetch').mockResolvedValue(mockResponse as unknown as Response);

      await service.deliver('del-1');

      expect(globalThis.fetch).toHaveBeenCalledWith(
        subWithHeaders.url,
        expect.objectContaining({
          headers: expect.objectContaining({ 'X-Custom': 'value' }),
        }),
      );

      (globalThis.fetch as jest.Mock).mockRestore();
    });

    it('should mark as FAILED and re-throw on non-ok response', async () => {
      (prisma.webhookDelivery.findUnique as jest.Mock).mockResolvedValue(deliveryWithSubscription);
      (prisma.webhookDelivery.update as jest.Mock).mockResolvedValue({});

      const mockResponse = {
        ok: false,
        status: 500,
        text: jest.fn().mockResolvedValue('Internal Server Error'),
      };
      jest.spyOn(globalThis, 'fetch').mockResolvedValue(mockResponse as unknown as Response);

      await expect(service.deliver('del-1')).rejects.toThrow('HTTP 500');

      expect(prisma.webhookDelivery.update).toHaveBeenCalledWith({
        where: { id: 'del-1' },
        data: {
          status: 'FAILED',
          lastError: expect.stringContaining('HTTP 500'),
        },
      });

      (globalThis.fetch as jest.Mock).mockRestore();
    });

    it('should mark as FAILED and re-throw on fetch error', async () => {
      (prisma.webhookDelivery.findUnique as jest.Mock).mockResolvedValue(deliveryWithSubscription);
      (prisma.webhookDelivery.update as jest.Mock).mockResolvedValue({});

      jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network error'));

      await expect(service.deliver('del-1')).rejects.toThrow('Network error');

      expect(prisma.webhookDelivery.update).toHaveBeenCalledWith({
        where: { id: 'del-1' },
        data: {
          status: 'FAILED',
          lastError: 'Network error',
        },
      });

      (globalThis.fetch as jest.Mock).mockRestore();
    });

    it('should handle non-Error thrown objects in catch block', async () => {
      (prisma.webhookDelivery.findUnique as jest.Mock).mockResolvedValue(deliveryWithSubscription);
      (prisma.webhookDelivery.update as jest.Mock).mockResolvedValue({});

      jest.spyOn(globalThis, 'fetch').mockRejectedValue('string error');

      await expect(service.deliver('del-1')).rejects.toBe('string error');

      expect(prisma.webhookDelivery.update).toHaveBeenCalledWith({
        where: { id: 'del-1' },
        data: {
          status: 'FAILED',
          lastError: 'string error',
        },
      });

      (globalThis.fetch as jest.Mock).mockRestore();
    });

    it('should handle response.text() failure gracefully', async () => {
      (prisma.webhookDelivery.findUnique as jest.Mock).mockResolvedValue(deliveryWithSubscription);
      (prisma.webhookDelivery.update as jest.Mock).mockResolvedValue({});

      const mockResponse = {
        ok: true,
        status: 200,
        text: jest.fn().mockRejectedValue(new Error('text parse failure')),
      };
      jest.spyOn(globalThis, 'fetch').mockResolvedValue(mockResponse as unknown as Response);

      await service.deliver('del-1');

      expect(prisma.webhookDelivery.update).toHaveBeenCalledWith({
        where: { id: 'del-1' },
        data: {
          status: 'SUCCEEDED',
          httpStatusCode: 200,
          responseBody: '',
        },
      });

      (globalThis.fetch as jest.Mock).mockRestore();
    });
  });

  describe('findBySubscriptionId', () => {
    it('should return deliveries for a subscription ordered by createdAt desc', async () => {
      (prisma.webhookDelivery.findMany as jest.Mock).mockResolvedValue([mockDelivery]);

      const result = await service.findBySubscriptionId('sub-1');

      expect(prisma.webhookDelivery.findMany).toHaveBeenCalledWith({
        where: { webhookSubscriptionId: 'sub-1' },
        orderBy: { createdAt: 'desc' },
        take: 50,
      });
      expect(result).toEqual([mockDelivery]);
    });

    it('should return empty array when no deliveries exist', async () => {
      (prisma.webhookDelivery.findMany as jest.Mock).mockResolvedValue([]);

      const result = await service.findBySubscriptionId('sub-1');

      expect(result).toEqual([]);
    });
  });
});
