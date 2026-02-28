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

    service = new WebhookDeliveryService(
      prisma,
      config,
      subscriptionService,
      webhookQueue as any,
    );
  });

  describe('sign', () => {
    it('should create correct HMAC-SHA256 signature', () => {
      const timestamp = '1709123456';
      const body = '{"test":"data"}';
      const secret = 'my-secret-key';

      const result = service.sign(timestamp, body, secret);

      const expected = createHmac('sha256', secret)
        .update(`${timestamp}.${body}`)
        .digest('hex');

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
});
