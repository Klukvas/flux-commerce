import { IdempotencyService } from './idempotency.service';
import { PrismaService } from '../../../common/database/prisma.service';
import { Prisma } from '@prisma/client';

describe('IdempotencyService', () => {
  let service: IdempotencyService;
  let prisma: jest.Mocked<PrismaService>;

  const now = new Date('2026-01-01T00:00:00.000Z');

  const mockKey = {
    id: 'idem-1',
    key: 'req-key-abc',
    method: 'POST /orders',
    requestHash: 'hash-abc',
    userId: 'user-1',
    responseStatus: null,
    responseBody: null,
    expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
    createdAt: now,
    updatedAt: now,
  };

  beforeEach(() => {
    prisma = {
      idempotencyKey: {
        create: jest.fn(),
        findUniqueOrThrow: jest.fn(),
        update: jest.fn(),
        deleteMany: jest.fn(),
      },
    } as unknown as jest.Mocked<PrismaService>;

    service = new IdempotencyService(prisma);
  });

  describe('checkOrCreate', () => {
    const p2002Error = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
      code: 'P2002',
      clientVersion: '5.0.0',
    });

    it('should create a new key when none exists and return existing: false', async () => {
      (prisma.idempotencyKey.create as jest.Mock).mockResolvedValue(mockKey);

      const result = await service.checkOrCreate(
        'req-key-abc',
        'POST /orders',
        'hash-abc',
        'user-1',
      );

      expect(prisma.idempotencyKey.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          key: 'req-key-abc',
          method: 'POST /orders',
          requestHash: 'hash-abc',
          userId: 'user-1',
          expiresAt: expect.any(Date),
        }),
      });
      expect(result.existing).toBe(false);
      expect(result.key).toEqual(mockKey);
    });

    it('should return existing: true when key exists and has a stored response', async () => {
      const keyWithResponse = {
        ...mockKey,
        responseStatus: 201,
        responseBody: { id: 'order-1' },
      };
      (prisma.idempotencyKey.create as jest.Mock).mockRejectedValue(p2002Error);
      (prisma.idempotencyKey.findUniqueOrThrow as jest.Mock).mockResolvedValue(keyWithResponse);

      const result = await service.checkOrCreate('req-key-abc', 'POST /orders', 'hash-abc');

      expect(prisma.idempotencyKey.create).toHaveBeenCalled();
      expect(prisma.idempotencyKey.findUniqueOrThrow).toHaveBeenCalledWith({
        where: { key: 'req-key-abc' },
      });
      expect(result.existing).toBe(true);
      expect(result.key).toEqual(keyWithResponse);
    });

    it('should return existing: false when key exists but has no stored response yet', async () => {
      (prisma.idempotencyKey.create as jest.Mock).mockRejectedValue(p2002Error);
      (prisma.idempotencyKey.findUniqueOrThrow as jest.Mock).mockResolvedValue(mockKey);

      const result = await service.checkOrCreate('req-key-abc', 'POST /orders', 'hash-abc');

      expect(prisma.idempotencyKey.create).toHaveBeenCalled();
      expect(prisma.idempotencyKey.findUniqueOrThrow).toHaveBeenCalledWith({
        where: { key: 'req-key-abc' },
      });
      expect(result.existing).toBe(false);
      expect(result.key).toEqual(mockKey);
    });

    it('should throw when an existing key is reused with a different request hash', async () => {
      (prisma.idempotencyKey.create as jest.Mock).mockRejectedValue(p2002Error);
      (prisma.idempotencyKey.findUniqueOrThrow as jest.Mock).mockResolvedValue(mockKey);

      await expect(
        service.checkOrCreate('req-key-abc', 'POST /orders', 'different-hash'),
      ).rejects.toThrow('Idempotency key reused with different request body');

      expect(prisma.idempotencyKey.create).toHaveBeenCalled();
    });

    it('should re-throw non-P2002 Prisma errors', async () => {
      const genericError = new Error('Connection lost');
      (prisma.idempotencyKey.create as jest.Mock).mockRejectedValue(genericError);

      await expect(
        service.checkOrCreate('req-key-abc', 'POST /orders', 'hash-abc'),
      ).rejects.toThrow('Connection lost');

      expect(prisma.idempotencyKey.findUniqueOrThrow).not.toHaveBeenCalled();
    });

    it('should create a key without userId when userId is omitted', async () => {
      (prisma.idempotencyKey.create as jest.Mock).mockResolvedValue({
        ...mockKey,
        userId: undefined,
      });

      const result = await service.checkOrCreate('req-key-no-user', 'GET /products', 'hash-xyz');

      expect(prisma.idempotencyKey.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          key: 'req-key-no-user',
          userId: undefined,
        }),
      });
      expect(result.existing).toBe(false);
    });
  });

  describe('saveResponse', () => {
    it('should update the key with the given response status and body', async () => {
      (prisma.idempotencyKey.update as jest.Mock).mockResolvedValue({
        ...mockKey,
        responseStatus: 201,
        responseBody: { id: 'order-1' },
      });

      await service.saveResponse('req-key-abc', 201, { id: 'order-1' });

      expect(prisma.idempotencyKey.update).toHaveBeenCalledWith({
        where: { key: 'req-key-abc' },
        data: {
          responseStatus: 201,
          responseBody: { id: 'order-1' },
        },
      });
    });

    it('should handle null response body', async () => {
      (prisma.idempotencyKey.update as jest.Mock).mockResolvedValue({
        ...mockKey,
        responseStatus: 204,
        responseBody: null,
      });

      await service.saveResponse('req-key-abc', 204, null);

      expect(prisma.idempotencyKey.update).toHaveBeenCalledWith({
        where: { key: 'req-key-abc' },
        data: {
          responseStatus: 204,
          responseBody: null,
        },
      });
    });
  });

  describe('cleanupExpired', () => {
    it('should delete expired keys and return the count', async () => {
      (prisma.idempotencyKey.deleteMany as jest.Mock).mockResolvedValue({ count: 7 });

      const count = await service.cleanupExpired();

      expect(prisma.idempotencyKey.deleteMany).toHaveBeenCalledWith({
        where: { expiresAt: { lt: expect.any(Date) } },
      });
      expect(count).toBe(7);
    });

    it('should return 0 when there are no expired keys', async () => {
      (prisma.idempotencyKey.deleteMany as jest.Mock).mockResolvedValue({ count: 0 });

      const count = await service.cleanupExpired();

      expect(count).toBe(0);
    });
  });

  describe('IdempotencyService.hashRequest', () => {
    it('should produce a deterministic SHA-256 hex string', () => {
      const hash1 = IdempotencyService.hashRequest({ foo: 'bar' });
      const hash2 = IdempotencyService.hashRequest({ foo: 'bar' });

      expect(hash1).toBe(hash2);
      expect(hash1).toMatch(/^[a-f0-9]{64}$/);
    });

    it('should produce different hashes for different inputs', () => {
      const h1 = IdempotencyService.hashRequest({ amount: 100 });
      const h2 = IdempotencyService.hashRequest({ amount: 200 });

      expect(h1).not.toBe(h2);
    });

    it('should handle null and empty object inputs', () => {
      const hashNull = IdempotencyService.hashRequest(null);
      const hashEmpty = IdempotencyService.hashRequest({});

      expect(hashNull).toMatch(/^[a-f0-9]{64}$/);
      expect(hashEmpty).toMatch(/^[a-f0-9]{64}$/);
      expect(hashNull).not.toBe(hashEmpty);
    });
  });
});
