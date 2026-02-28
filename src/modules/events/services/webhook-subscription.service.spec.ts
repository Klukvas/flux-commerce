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

  describe('decryptSecret', () => {
    it('should decrypt the stored secret', () => {
      const result = service.decryptSecret(mockSubscription as any);

      expect(crypto.decrypt).toHaveBeenCalledWith(
        Buffer.from(mockSubscription.secretEncrypted),
      );
      expect(result).toBe('decrypted-plain-secret');
    });
  });
});
