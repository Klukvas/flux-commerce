import { WebhooksResolver } from './webhooks.resolver';
import { WebhookSubscriptionService } from '../services/webhook-subscription.service';
import { WebhookDeliveryService } from '../services/webhook-delivery.service';

describe('WebhooksResolver', () => {
  let resolver: WebhooksResolver;
  let subscriptionService: jest.Mocked<WebhookSubscriptionService>;
  let deliveryService: jest.Mocked<WebhookDeliveryService>;

  const validUuid = '550e8400-e29b-41d4-a716-446655440000';

  const mockSubscription = {
    id: validUuid,
    url: 'https://example.com/webhook',
    eventTypes: ['order.created', 'order.updated'],
    description: 'Test webhook',
    isActive: true,
    createdAt: new Date('2025-01-01'),
    updatedAt: new Date('2025-01-01'),
  };

  const mockDelivery = {
    id: 'delivery-1',
    subscriptionId: validUuid,
    eventType: 'order.created',
    payload: { orderId: 'order-1' },
    statusCode: 200,
    response: 'OK',
    deliveredAt: new Date('2025-01-01'),
  };

  beforeEach(() => {
    subscriptionService = {
      findAll: jest.fn(),
      findById: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      rotateSecret: jest.fn(),
    } as unknown as jest.Mocked<WebhookSubscriptionService>;

    deliveryService = {
      findBySubscriptionId: jest.fn(),
    } as unknown as jest.Mocked<WebhookDeliveryService>;

    resolver = new WebhooksResolver(subscriptionService, deliveryService);
  });

  // ── webhookSubscriptions query ────────────────────────────

  describe('webhookSubscriptions', () => {
    it('returns all subscriptions', async () => {
      subscriptionService.findAll.mockResolvedValue([mockSubscription] as never);

      const result = await resolver.webhookSubscriptions();

      expect(subscriptionService.findAll).toHaveBeenCalled();
      expect(result).toHaveLength(1);
    });

    it('returns empty array when no subscriptions exist', async () => {
      subscriptionService.findAll.mockResolvedValue([]);

      const result = await resolver.webhookSubscriptions();

      expect(result).toEqual([]);
    });
  });

  // ── webhookSubscription query ─────────────────────────────

  describe('webhookSubscription', () => {
    it('returns subscription by id', async () => {
      subscriptionService.findById.mockResolvedValue(
        mockSubscription as never,
      );

      const result = await resolver.webhookSubscription(validUuid);

      expect(subscriptionService.findById).toHaveBeenCalledWith(validUuid);
      expect(result).toEqual(mockSubscription);
    });

    it('returns null when subscription is not found', async () => {
      subscriptionService.findById.mockResolvedValue(null);

      const result = await resolver.webhookSubscription('missing-id');

      expect(result).toBeNull();
    });
  });

  // ── webhookDeliveries query ───────────────────────────────

  describe('webhookDeliveries', () => {
    it('returns deliveries for a subscription', async () => {
      deliveryService.findBySubscriptionId.mockResolvedValue(
        [mockDelivery] as never,
      );

      const result = await resolver.webhookDeliveries(validUuid);

      expect(deliveryService.findBySubscriptionId).toHaveBeenCalledWith(
        validUuid,
      );
      expect(result).toHaveLength(1);
    });

    it('returns empty array when no deliveries exist', async () => {
      deliveryService.findBySubscriptionId.mockResolvedValue([]);

      const result = await resolver.webhookDeliveries(validUuid);

      expect(result).toEqual([]);
    });
  });

  // ── createWebhookSubscription ─────────────────────────────

  describe('createWebhookSubscription', () => {
    const validInput = {
      url: 'https://example.com/webhook',
      eventTypes: ['order.created'],
    };

    it('returns subscription and secret on valid input', async () => {
      subscriptionService.create.mockResolvedValue({
        subscription: mockSubscription,
        secret: 'whsec_abc123',
      } as never);

      const result = await resolver.createWebhookSubscription(
        validInput as never,
      );

      expect(subscriptionService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          url: 'https://example.com/webhook',
          eventTypes: ['order.created'],
        }),
      );
      expect(result).toEqual(
        expect.objectContaining({
          subscription: expect.objectContaining({ id: validUuid }),
          secret: 'whsec_abc123',
        }),
      );
    });

    it('returns VALIDATION_ERROR for invalid URL', async () => {
      const result = await resolver.createWebhookSubscription({
        url: 'not-a-url',
        eventTypes: ['order.created'],
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Validation failed',
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'url' }),
          ]),
        }),
      );
      expect(subscriptionService.create).not.toHaveBeenCalled();
    });

    it('returns VALIDATION_ERROR for empty eventTypes array', async () => {
      const result = await resolver.createWebhookSubscription({
        url: 'https://example.com/webhook',
        eventTypes: [],
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'eventTypes' }),
          ]),
        }),
      );
    });

    it('returns VALIDATION_ERROR for eventTypes with empty strings', async () => {
      const result = await resolver.createWebhookSubscription({
        url: 'https://example.com/webhook',
        eventTypes: [''],
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      );
    });

    it('accepts optional description', async () => {
      subscriptionService.create.mockResolvedValue({
        subscription: mockSubscription,
        secret: 'whsec_abc123',
      } as never);

      const result = await resolver.createWebhookSubscription({
        ...validInput,
        description: 'My webhook endpoint',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          subscription: expect.objectContaining({ id: validUuid }),
        }),
      );
    });
  });

  // ── updateWebhookSubscription ─────────────────────────────

  describe('updateWebhookSubscription', () => {
    const validInput = {
      id: validUuid,
      url: 'https://example.com/webhook-v2',
    };

    it('returns updated subscription on valid input', async () => {
      subscriptionService.findById.mockResolvedValue(
        mockSubscription as never,
      );
      const updated = {
        ...mockSubscription,
        url: 'https://example.com/webhook-v2',
      };
      subscriptionService.update.mockResolvedValue(updated as never);

      const result = await resolver.updateWebhookSubscription(
        validInput as never,
      );

      expect(subscriptionService.update).toHaveBeenCalledWith(
        validUuid,
        expect.objectContaining({ url: 'https://example.com/webhook-v2' }),
      );
      expect(result).toEqual(
        expect.objectContaining({
          subscription: expect.objectContaining({
            url: 'https://example.com/webhook-v2',
          }),
        }),
      );
    });

    it('returns NOT_FOUND when subscription does not exist', async () => {
      subscriptionService.findById.mockResolvedValue(null);

      const result = await resolver.updateWebhookSubscription(
        validInput as never,
      );

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Webhook subscription not found',
          code: 'NOT_FOUND',
          entity: 'WebhookSubscription',
          entityId: validUuid,
        }),
      );
      expect(subscriptionService.update).not.toHaveBeenCalled();
    });

    it('returns VALIDATION_ERROR for invalid UUID id', async () => {
      const result = await resolver.updateWebhookSubscription({
        id: 'not-a-uuid',
        url: 'https://example.com/webhook',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'id' }),
          ]),
        }),
      );
    });

    it('returns VALIDATION_ERROR for invalid URL in update', async () => {
      const result = await resolver.updateWebhookSubscription({
        id: validUuid,
        url: 'not-valid',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'url' }),
          ]),
        }),
      );
    });

    it('can update isActive flag', async () => {
      subscriptionService.findById.mockResolvedValue(
        mockSubscription as never,
      );
      subscriptionService.update.mockResolvedValue({
        ...mockSubscription,
        isActive: false,
      } as never);

      const result = await resolver.updateWebhookSubscription({
        id: validUuid,
        isActive: false,
      } as never);

      expect(subscriptionService.update).toHaveBeenCalledWith(
        validUuid,
        expect.objectContaining({ isActive: false }),
      );
      expect(result).toEqual(
        expect.objectContaining({
          subscription: expect.objectContaining({ isActive: false }),
        }),
      );
    });
  });

  // ── deleteWebhookSubscription ─────────────────────────────

  describe('deleteWebhookSubscription', () => {
    it('returns deleted true when subscription exists', async () => {
      subscriptionService.findById.mockResolvedValue(
        mockSubscription as never,
      );
      subscriptionService.delete.mockResolvedValue(undefined);

      const result = await resolver.deleteWebhookSubscription(validUuid);

      expect(subscriptionService.delete).toHaveBeenCalledWith(validUuid);
      expect(result).toEqual({ deleted: true });
    });

    it('returns NOT_FOUND when subscription does not exist', async () => {
      subscriptionService.findById.mockResolvedValue(null);

      const result = await resolver.deleteWebhookSubscription('missing-id');

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Webhook subscription not found',
          code: 'NOT_FOUND',
          entity: 'WebhookSubscription',
          entityId: 'missing-id',
        }),
      );
      expect(subscriptionService.delete).not.toHaveBeenCalled();
    });
  });

  // ── rotateWebhookSecret ───────────────────────────────────

  describe('rotateWebhookSecret', () => {
    it('returns subscription and new secret on success', async () => {
      subscriptionService.findById.mockResolvedValue(
        mockSubscription as never,
      );
      subscriptionService.rotateSecret.mockResolvedValue({
        subscription: mockSubscription,
        secret: 'whsec_new_secret',
      } as never);

      const result = await resolver.rotateWebhookSecret(validUuid);

      expect(subscriptionService.rotateSecret).toHaveBeenCalledWith(validUuid);
      expect(result).toEqual(
        expect.objectContaining({
          subscription: expect.objectContaining({ id: validUuid }),
          secret: 'whsec_new_secret',
        }),
      );
    });

    it('returns NOT_FOUND when subscription does not exist', async () => {
      subscriptionService.findById.mockResolvedValue(null);

      const result = await resolver.rotateWebhookSecret('missing-id');

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Webhook subscription not found',
          code: 'NOT_FOUND',
          entity: 'WebhookSubscription',
          entityId: 'missing-id',
        }),
      );
      expect(subscriptionService.rotateSecret).not.toHaveBeenCalled();
    });
  });
});
