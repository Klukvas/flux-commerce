import { WebhookSubscriptionService } from './webhook-subscription.service';
import { PrismaService } from '../../../common/database/prisma.service';
import { CryptoService } from '../../../common/crypto/crypto.service';

describe('WebhookSubscriptionService', () => {
  let service: WebhookSubscriptionService;
  let prisma: jest.Mocked<PrismaService>;
  let crypto: jest.Mocked<CryptoService>;

  const mockSubscription = {
    id: 'sub-1',
    url: 'https://example.com/webhook',
    eventTypes: ['order.placed', 'payment.captured'],
    secretEncrypted: Buffer.from('encrypted-secret'),
    description: 'Test subscription',
    headers: null,
    isActive: true,
    createdAt: new Date('2026-02-28T10:00:00Z'),
    updatedAt: new Date('2026-02-28T10:00:00Z'),
  };

  beforeEach(() => {
    prisma = {
      webhookSubscription: {
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        findUnique: jest.fn(),
        findMany: jest.fn(),
      },
    } as unknown as jest.Mocked<PrismaService>;

    crypto = {
      encrypt: jest.fn().mockReturnValue(Buffer.from('encrypted-secret')),
      decrypt: jest.fn().mockReturnValue('decrypted-plain-secret'),
    } as unknown as jest.Mocked<CryptoService>;

    service = new WebhookSubscriptionService(prisma, crypto);
  });

  describe('create', () => {
    it('should generate random secret, encrypt it, store secretEncrypted, and return plaintext', async () => {
      (prisma.webhookSubscription.create as jest.Mock).mockResolvedValue(mockSubscription);

      const result = await service.create({
        url: 'https://example.com/webhook',
        eventTypes: ['order.placed'],
        description: 'Test subscription',
      });

      expect(crypto.encrypt).toHaveBeenCalledWith(expect.any(String));
      expect(prisma.webhookSubscription.create).toHaveBeenCalledWith({
        data: {
          url: 'https://example.com/webhook',
          eventTypes: ['order.placed'],
          secretEncrypted: expect.any(Uint8Array),
          description: 'Test subscription',
          headers: undefined,
        },
      });
      expect(result.subscription).toEqual(mockSubscription);
      expect(typeof result.secret).toBe('string');
      expect(result.secret.length).toBe(64); // 32 bytes as hex
    });
  });

  describe('rotateSecret', () => {
    it('should generate new secret, re-encrypt, and update subscription', async () => {
      (prisma.webhookSubscription.update as jest.Mock).mockResolvedValue(mockSubscription);

      const result = await service.rotateSecret('sub-1');

      expect(crypto.encrypt).toHaveBeenCalledWith(expect.any(String));
      expect(prisma.webhookSubscription.update).toHaveBeenCalledWith({
        where: { id: 'sub-1' },
        data: { secretEncrypted: expect.any(Uint8Array) },
      });
      expect(result.subscription).toEqual(mockSubscription);
      expect(typeof result.secret).toBe('string');
      expect(result.secret.length).toBe(64);
    });
  });

  describe('findActiveByEventType', () => {
    it('should filter by eventType and isActive', async () => {
      (prisma.webhookSubscription.findMany as jest.Mock).mockResolvedValue([mockSubscription]);

      const result = await service.findActiveByEventType('order.placed');

      expect(prisma.webhookSubscription.findMany).toHaveBeenCalledWith({
        where: {
          isActive: true,
          eventTypes: { has: 'order.placed' },
        },
      });
      expect(result).toEqual([mockSubscription]);
    });

    it('should return empty array when no subscriptions match', async () => {
      (prisma.webhookSubscription.findMany as jest.Mock).mockResolvedValue([]);

      const result = await service.findActiveByEventType('unknown.event');

      expect(result).toEqual([]);
    });
  });

  describe('create with headers', () => {
    it('should pass headers when provided', async () => {
      (prisma.webhookSubscription.create as jest.Mock).mockResolvedValue(mockSubscription);

      await service.create({
        url: 'https://example.com/webhook',
        eventTypes: ['order.placed'],
        headers: { 'X-Custom': 'value' },
      });

      expect(prisma.webhookSubscription.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          headers: { 'X-Custom': 'value' },
        }),
      });
    });
  });

  describe('update', () => {
    it('should update only provided fields', async () => {
      (prisma.webhookSubscription.update as jest.Mock).mockResolvedValue({
        ...mockSubscription,
        url: 'https://new-url.com/hook',
      });

      const result = await service.update('sub-1', {
        url: 'https://new-url.com/hook',
      });

      expect(prisma.webhookSubscription.update).toHaveBeenCalledWith({
        where: { id: 'sub-1' },
        data: { url: 'https://new-url.com/hook' },
      });
      expect(result.url).toBe('https://new-url.com/hook');
    });

    it('should update eventTypes when provided', async () => {
      (prisma.webhookSubscription.update as jest.Mock).mockResolvedValue(mockSubscription);

      await service.update('sub-1', {
        eventTypes: ['order.placed', 'order.cancelled'],
      });

      expect(prisma.webhookSubscription.update).toHaveBeenCalledWith({
        where: { id: 'sub-1' },
        data: { eventTypes: ['order.placed', 'order.cancelled'] },
      });
    });

    it('should update description when provided', async () => {
      (prisma.webhookSubscription.update as jest.Mock).mockResolvedValue(mockSubscription);

      await service.update('sub-1', {
        description: 'Updated description',
      });

      expect(prisma.webhookSubscription.update).toHaveBeenCalledWith({
        where: { id: 'sub-1' },
        data: { description: 'Updated description' },
      });
    });

    it('should update headers when provided', async () => {
      (prisma.webhookSubscription.update as jest.Mock).mockResolvedValue(mockSubscription);

      await service.update('sub-1', {
        headers: { 'X-New-Header': 'val' },
      });

      expect(prisma.webhookSubscription.update).toHaveBeenCalledWith({
        where: { id: 'sub-1' },
        data: { headers: { 'X-New-Header': 'val' } },
      });
    });

    it('should update isActive when provided', async () => {
      (prisma.webhookSubscription.update as jest.Mock).mockResolvedValue({
        ...mockSubscription,
        isActive: false,
      });

      await service.update('sub-1', {
        isActive: false,
      });

      expect(prisma.webhookSubscription.update).toHaveBeenCalledWith({
        where: { id: 'sub-1' },
        data: { isActive: false },
      });
    });

    it('should not include fields that are undefined', async () => {
      (prisma.webhookSubscription.update as jest.Mock).mockResolvedValue(mockSubscription);

      await service.update('sub-1', {});

      expect(prisma.webhookSubscription.update).toHaveBeenCalledWith({
        where: { id: 'sub-1' },
        data: {},
      });
    });
  });

  describe('delete', () => {
    it('should delete subscription by id', async () => {
      (prisma.webhookSubscription.delete as jest.Mock).mockResolvedValue(mockSubscription);

      const result = await service.delete('sub-1');

      expect(prisma.webhookSubscription.delete).toHaveBeenCalledWith({
        where: { id: 'sub-1' },
      });
      expect(result).toEqual(mockSubscription);
    });
  });

  describe('findById', () => {
    it('should return subscription when found', async () => {
      (prisma.webhookSubscription.findUnique as jest.Mock).mockResolvedValue(mockSubscription);

      const result = await service.findById('sub-1');

      expect(prisma.webhookSubscription.findUnique).toHaveBeenCalledWith({
        where: { id: 'sub-1' },
      });
      expect(result).toEqual(mockSubscription);
    });

    it('should return null when not found', async () => {
      (prisma.webhookSubscription.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await service.findById('missing-id');

      expect(result).toBeNull();
    });
  });

  describe('findAll', () => {
    it('should return all subscriptions ordered by createdAt desc', async () => {
      (prisma.webhookSubscription.findMany as jest.Mock).mockResolvedValue([mockSubscription]);

      const result = await service.findAll();

      expect(prisma.webhookSubscription.findMany).toHaveBeenCalledWith({
        orderBy: { createdAt: 'desc' },
      });
      expect(result).toEqual([mockSubscription]);
    });
  });

  describe('decryptSecret', () => {
    it('should decrypt the stored secret', () => {
      const result = service.decryptSecret(mockSubscription as any);

      expect(crypto.decrypt).toHaveBeenCalledWith(Buffer.from(mockSubscription.secretEncrypted));
      expect(result).toBe('decrypted-plain-secret');
    });
  });
});
