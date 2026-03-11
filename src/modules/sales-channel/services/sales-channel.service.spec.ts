import { Test } from '@nestjs/testing';
import { createHash, randomBytes } from 'crypto';
import { SalesChannelService } from './sales-channel.service.js';
import { SalesChannelCacheService } from './sales-channel-cache.service.js';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { NotFoundError } from '../../../common/errors/not-found.error.js';
import { ValidationError } from '../../../common/errors/validation.error.js';
import { SalesChannelError } from '../../../common/errors/sales-channel.error.js';
import type { CachedChannelData } from '../../../common/graphql/gql-context.type.js';

function hashKey(rawKey: string): string {
  return createHash('sha256').update(rawKey).digest('hex');
}

describe('SalesChannelService', () => {
  let service: SalesChannelService;
  let prisma: Record<string, any>;
  let cache: Record<string, jest.Mock>;

  const mockChannel = {
    id: 'ch-1',
    name: 'Web Store',
    slug: 'web-store',
    description: 'Main store',
    defaultCurrencyCode: 'USD',
    defaultLocale: 'en-US',
    isActive: true,
    metadata: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    apiKeys: [],
  };

  const mockCachedData: CachedChannelData = {
    id: 'ch-1',
    name: 'Web Store',
    slug: 'web-store',
    defaultCurrencyCode: 'USD',
    defaultLocale: 'en-US',
    isActive: true,
    metadata: null,
  };

  beforeEach(async () => {
    cache = {
      getByKeyHash: jest.fn(),
      getById: jest.fn(),
      setByKeyHash: jest.fn(),
      setById: jest.fn(),
      invalidateByKeyHash: jest.fn(),
      invalidateById: jest.fn(),
      invalidateAll: jest.fn(),
    };

    prisma = {
      salesChannel: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      salesChannelApiKey: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      productSalesChannel: { createMany: jest.fn(), deleteMany: jest.fn() },
      categorySalesChannel: { createMany: jest.fn(), deleteMany: jest.fn() },
      collectionSalesChannel: { createMany: jest.fn(), deleteMany: jest.fn() },
      shippingMethodSalesChannel: { createMany: jest.fn(), deleteMany: jest.fn() },
    };

    const module = await Test.createTestingModule({
      providers: [
        SalesChannelService,
        { provide: PrismaService, useValue: prisma },
        { provide: SalesChannelCacheService, useValue: cache },
      ],
    }).compile();

    service = module.get(SalesChannelService);
  });

  describe('resolveByApiKey', () => {
    const rawKey = `sc_pk_${randomBytes(16).toString('hex')}`;
    const keyHash = hashKey(rawKey);

    it('returns cached channel on cache hit', async () => {
      cache.getByKeyHash.mockResolvedValue(mockCachedData);
      prisma.salesChannelApiKey.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.resolveByApiKey(rawKey);

      expect(result).toEqual(mockCachedData);
      expect(cache.getByKeyHash).toHaveBeenCalledWith(keyHash);
    });

    it('falls back to DB on cache miss and populates cache', async () => {
      cache.getByKeyHash.mockResolvedValue(null);
      prisma.salesChannelApiKey.findUnique.mockResolvedValue({
        id: 'key-1',
        keyHash,
        isActive: true,
        expiresAt: null,
        salesChannel: mockChannel,
      });
      cache.setByKeyHash.mockResolvedValue(undefined);
      prisma.salesChannelApiKey.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.resolveByApiKey(rawKey);

      expect(result).toEqual(mockCachedData);
      expect(prisma.salesChannelApiKey.findUnique).toHaveBeenCalledWith({
        where: { keyHash },
        include: { salesChannel: true },
      });
      expect(cache.setByKeyHash).toHaveBeenCalledWith(keyHash, mockCachedData);
    });

    it('returns null for non-existent key', async () => {
      cache.getByKeyHash.mockResolvedValue(null);
      prisma.salesChannelApiKey.findUnique.mockResolvedValue(null);

      const result = await service.resolveByApiKey(rawKey);

      expect(result).toBeNull();
    });

    it('returns null for inactive key', async () => {
      cache.getByKeyHash.mockResolvedValue(null);
      prisma.salesChannelApiKey.findUnique.mockResolvedValue({
        id: 'key-1',
        keyHash,
        isActive: false,
        expiresAt: null,
        salesChannel: mockChannel,
      });

      const result = await service.resolveByApiKey(rawKey);

      expect(result).toBeNull();
    });

    it('returns null for expired key', async () => {
      cache.getByKeyHash.mockResolvedValue(null);
      prisma.salesChannelApiKey.findUnique.mockResolvedValue({
        id: 'key-1',
        keyHash,
        isActive: true,
        expiresAt: new Date('2020-01-01'),
        salesChannel: mockChannel,
      });

      const result = await service.resolveByApiKey(rawKey);

      expect(result).toBeNull();
    });

    it('returns null for inactive channel', async () => {
      cache.getByKeyHash.mockResolvedValue(null);
      prisma.salesChannelApiKey.findUnique.mockResolvedValue({
        id: 'key-1',
        keyHash,
        isActive: true,
        expiresAt: null,
        salesChannel: { ...mockChannel, isActive: false },
      });

      const result = await service.resolveByApiKey(rawKey);

      expect(result).toBeNull();
    });
  });

  describe('findAll', () => {
    it('returns all channels', async () => {
      prisma.salesChannel.findMany.mockResolvedValue([mockChannel]);

      const result = await service.findAll();

      expect(result).toEqual([mockChannel]);
      expect(prisma.salesChannel.findMany).toHaveBeenCalledWith({
        orderBy: { name: 'asc' },
        include: { apiKeys: true },
      });
    });
  });

  describe('findById', () => {
    it('returns channel by id', async () => {
      prisma.salesChannel.findUnique.mockResolvedValue(mockChannel);

      const result = await service.findById('ch-1');

      expect(result).toEqual(mockChannel);
    });

    it('returns null for non-existent channel', async () => {
      prisma.salesChannel.findUnique.mockResolvedValue(null);

      const result = await service.findById('ch-999');

      expect(result).toBeNull();
    });
  });

  describe('create', () => {
    it('creates a new channel', async () => {
      prisma.salesChannel.findFirst.mockResolvedValue(null);
      prisma.salesChannel.create.mockResolvedValue(mockChannel);

      const result = await service.create({
        name: 'Web Store',
        slug: 'web-store',
        description: 'Main store',
      });

      expect(result).toEqual(mockChannel);
    });

    it('throws ValidationError for duplicate name', async () => {
      prisma.salesChannel.findFirst.mockResolvedValue(mockChannel);

      await expect(service.create({ name: 'Web Store', slug: 'web-store-2' })).rejects.toThrow(
        ValidationError,
      );
    });
  });

  describe('update', () => {
    it('updates an existing channel', async () => {
      const updatedChannel = { ...mockChannel, name: 'Updated Store' };
      prisma.salesChannel.findUnique
        .mockResolvedValueOnce(mockChannel) // existing check
        .mockResolvedValueOnce(null); // duplicate name check (no duplicate)
      prisma.salesChannel.update.mockResolvedValue(updatedChannel);
      prisma.salesChannelApiKey.findMany.mockResolvedValue([]);

      const result = await service.update('ch-1', { name: 'Updated Store' });

      expect(result.name).toBe('Updated Store');
      expect(cache.invalidateById).toHaveBeenCalledWith('ch-1');
    });

    it('throws NotFoundError for non-existent channel', async () => {
      prisma.salesChannel.findUnique.mockResolvedValue(null);

      await expect(service.update('ch-999', { name: 'Updated' })).rejects.toThrow(NotFoundError);
    });

    it('throws ValidationError for duplicate name', async () => {
      prisma.salesChannel.findUnique
        .mockResolvedValueOnce(mockChannel) // existing check
        .mockResolvedValueOnce({ ...mockChannel, id: 'ch-2' }); // duplicate name check
      prisma.salesChannelApiKey.findMany.mockResolvedValue([]);

      await expect(service.update('ch-1', { name: 'Duplicate Name' })).rejects.toThrow(
        ValidationError,
      );
    });
  });

  describe('delete', () => {
    it('deletes a channel', async () => {
      prisma.salesChannel.findUnique.mockResolvedValue(mockChannel);
      prisma.salesChannel.delete.mockResolvedValue(mockChannel);
      prisma.salesChannelApiKey.findMany.mockResolvedValue([]);

      const result = await service.delete('ch-1');

      expect(result).toEqual(mockChannel);
      expect(cache.invalidateById).toHaveBeenCalledWith('ch-1');
    });

    it('throws NotFoundError for non-existent channel', async () => {
      prisma.salesChannel.findUnique.mockResolvedValue(null);

      await expect(service.delete('ch-999')).rejects.toThrow(NotFoundError);
    });
  });

  describe('createApiKey', () => {
    it('creates a new API key', async () => {
      prisma.salesChannel.findUnique.mockResolvedValue(mockChannel);
      prisma.salesChannelApiKey.create.mockResolvedValue({
        id: 'key-1',
        salesChannelId: 'ch-1',
        keyPrefix: 'sc_pk_ab',
        keyHash: 'hash123',
        label: 'Test key',
        isActive: true,
        createdAt: new Date(),
      });

      const result = await service.createApiKey('ch-1', 'Test key');

      expect(result.rawKey).toMatch(/^sc_pk_[a-f0-9]{32}$/);
      expect(result.apiKey.id).toBe('key-1');
    });

    it('throws NotFoundError for non-existent channel', async () => {
      prisma.salesChannel.findUnique.mockResolvedValue(null);

      await expect(service.createApiKey('ch-999')).rejects.toThrow(NotFoundError);
    });
  });

  describe('revokeApiKey', () => {
    it('revokes an active API key', async () => {
      const mockKey = {
        id: 'key-1',
        keyHash: 'hash123',
        keyPrefix: 'sc_pk_ab',
        isActive: true,
        salesChannelId: 'ch-1',
      };
      prisma.salesChannelApiKey.findUnique.mockResolvedValue(mockKey);
      prisma.salesChannelApiKey.update.mockResolvedValue({ ...mockKey, isActive: false });

      const result = await service.revokeApiKey('key-1');

      expect(result.isActive).toBe(false);
      expect(cache.invalidateByKeyHash).toHaveBeenCalledWith('hash123');
    });

    it('throws NotFoundError for non-existent key', async () => {
      prisma.salesChannelApiKey.findUnique.mockResolvedValue(null);

      await expect(service.revokeApiKey('key-999')).rejects.toThrow(NotFoundError);
    });

    it('throws SalesChannelError for already-revoked key', async () => {
      prisma.salesChannelApiKey.findUnique.mockResolvedValue({
        id: 'key-1',
        keyHash: 'hash123',
        isActive: false,
      });

      await expect(service.revokeApiKey('key-1')).rejects.toThrow(SalesChannelError);
    });
  });

  describe('Channel Assignment', () => {
    describe('assignProductsToChannel', () => {
      it('assigns products and returns inserted count', async () => {
        prisma.salesChannel.findUnique.mockResolvedValue(mockChannel);
        prisma.productSalesChannel.createMany.mockResolvedValue({ count: 2 });

        const result = await service.assignProductsToChannel('ch-1', ['p-1', 'p-2']);

        expect(result).toBe(2);
        expect(prisma.salesChannel.findUnique).toHaveBeenCalledWith({ where: { id: 'ch-1' } });
        expect(prisma.productSalesChannel.createMany).toHaveBeenCalledWith({
          data: [
            { productId: 'p-1', salesChannelId: 'ch-1' },
            { productId: 'p-2', salesChannelId: 'ch-1' },
          ],
          skipDuplicates: true,
        });
      });

      it('throws NotFoundError when channel does not exist', async () => {
        prisma.salesChannel.findUnique.mockResolvedValue(null);

        await expect(service.assignProductsToChannel('ch-999', ['p-1'])).rejects.toThrow(
          NotFoundError,
        );
        expect(prisma.productSalesChannel.createMany).not.toHaveBeenCalled();
      });
    });

    describe('removeProductsFromChannel', () => {
      it('removes products and returns deleted count', async () => {
        prisma.salesChannel.findUnique.mockResolvedValue(mockChannel);
        prisma.productSalesChannel.deleteMany.mockResolvedValue({ count: 1 });

        const result = await service.removeProductsFromChannel('ch-1', ['p-1']);

        expect(result).toBe(1);
        expect(prisma.salesChannel.findUnique).toHaveBeenCalledWith({ where: { id: 'ch-1' } });
        expect(prisma.productSalesChannel.deleteMany).toHaveBeenCalledWith({
          where: { salesChannelId: 'ch-1', productId: { in: ['p-1'] } },
        });
      });

      it('throws NotFoundError when channel does not exist', async () => {
        prisma.salesChannel.findUnique.mockResolvedValue(null);

        await expect(service.removeProductsFromChannel('ch-999', ['p-1'])).rejects.toThrow(
          NotFoundError,
        );
        expect(prisma.productSalesChannel.deleteMany).not.toHaveBeenCalled();
      });
    });

    describe('assignCategoriesToChannel', () => {
      it('assigns categories and returns inserted count', async () => {
        prisma.salesChannel.findUnique.mockResolvedValue(mockChannel);
        prisma.categorySalesChannel.createMany.mockResolvedValue({ count: 3 });

        const result = await service.assignCategoriesToChannel('ch-1', ['cat-1', 'cat-2', 'cat-3']);

        expect(result).toBe(3);
        expect(prisma.salesChannel.findUnique).toHaveBeenCalledWith({ where: { id: 'ch-1' } });
        expect(prisma.categorySalesChannel.createMany).toHaveBeenCalledWith({
          data: [
            { categoryId: 'cat-1', salesChannelId: 'ch-1' },
            { categoryId: 'cat-2', salesChannelId: 'ch-1' },
            { categoryId: 'cat-3', salesChannelId: 'ch-1' },
          ],
          skipDuplicates: true,
        });
      });

      it('throws NotFoundError when channel does not exist', async () => {
        prisma.salesChannel.findUnique.mockResolvedValue(null);

        await expect(service.assignCategoriesToChannel('ch-999', ['cat-1'])).rejects.toThrow(
          NotFoundError,
        );
        expect(prisma.categorySalesChannel.createMany).not.toHaveBeenCalled();
      });
    });

    describe('removeCategoriesFromChannel', () => {
      it('removes categories and returns deleted count', async () => {
        prisma.salesChannel.findUnique.mockResolvedValue(mockChannel);
        prisma.categorySalesChannel.deleteMany.mockResolvedValue({ count: 2 });

        const result = await service.removeCategoriesFromChannel('ch-1', ['cat-1', 'cat-2']);

        expect(result).toBe(2);
        expect(prisma.salesChannel.findUnique).toHaveBeenCalledWith({ where: { id: 'ch-1' } });
        expect(prisma.categorySalesChannel.deleteMany).toHaveBeenCalledWith({
          where: { salesChannelId: 'ch-1', categoryId: { in: ['cat-1', 'cat-2'] } },
        });
      });

      it('throws NotFoundError when channel does not exist', async () => {
        prisma.salesChannel.findUnique.mockResolvedValue(null);

        await expect(service.removeCategoriesFromChannel('ch-999', ['cat-1'])).rejects.toThrow(
          NotFoundError,
        );
        expect(prisma.categorySalesChannel.deleteMany).not.toHaveBeenCalled();
      });
    });

    describe('assignCollectionsToChannel', () => {
      it('assigns collections and returns inserted count', async () => {
        prisma.salesChannel.findUnique.mockResolvedValue(mockChannel);
        prisma.collectionSalesChannel.createMany.mockResolvedValue({ count: 2 });

        const result = await service.assignCollectionsToChannel('ch-1', ['col-1', 'col-2']);

        expect(result).toBe(2);
        expect(prisma.salesChannel.findUnique).toHaveBeenCalledWith({ where: { id: 'ch-1' } });
        expect(prisma.collectionSalesChannel.createMany).toHaveBeenCalledWith({
          data: [
            { collectionId: 'col-1', salesChannelId: 'ch-1' },
            { collectionId: 'col-2', salesChannelId: 'ch-1' },
          ],
          skipDuplicates: true,
        });
      });

      it('throws NotFoundError when channel does not exist', async () => {
        prisma.salesChannel.findUnique.mockResolvedValue(null);

        await expect(service.assignCollectionsToChannel('ch-999', ['col-1'])).rejects.toThrow(
          NotFoundError,
        );
        expect(prisma.collectionSalesChannel.createMany).not.toHaveBeenCalled();
      });
    });

    describe('removeCollectionsFromChannel', () => {
      it('removes collections and returns deleted count', async () => {
        prisma.salesChannel.findUnique.mockResolvedValue(mockChannel);
        prisma.collectionSalesChannel.deleteMany.mockResolvedValue({ count: 1 });

        const result = await service.removeCollectionsFromChannel('ch-1', ['col-1']);

        expect(result).toBe(1);
        expect(prisma.salesChannel.findUnique).toHaveBeenCalledWith({ where: { id: 'ch-1' } });
        expect(prisma.collectionSalesChannel.deleteMany).toHaveBeenCalledWith({
          where: { salesChannelId: 'ch-1', collectionId: { in: ['col-1'] } },
        });
      });

      it('throws NotFoundError when channel does not exist', async () => {
        prisma.salesChannel.findUnique.mockResolvedValue(null);

        await expect(service.removeCollectionsFromChannel('ch-999', ['col-1'])).rejects.toThrow(
          NotFoundError,
        );
        expect(prisma.collectionSalesChannel.deleteMany).not.toHaveBeenCalled();
      });
    });

    describe('assignShippingMethodsToChannel', () => {
      it('assigns shipping methods and returns inserted count', async () => {
        prisma.salesChannel.findUnique.mockResolvedValue(mockChannel);
        prisma.shippingMethodSalesChannel.createMany.mockResolvedValue({ count: 2 });

        const result = await service.assignShippingMethodsToChannel('ch-1', ['sm-1', 'sm-2']);

        expect(result).toBe(2);
        expect(prisma.salesChannel.findUnique).toHaveBeenCalledWith({ where: { id: 'ch-1' } });
        expect(prisma.shippingMethodSalesChannel.createMany).toHaveBeenCalledWith({
          data: [
            { shippingMethodId: 'sm-1', salesChannelId: 'ch-1' },
            { shippingMethodId: 'sm-2', salesChannelId: 'ch-1' },
          ],
          skipDuplicates: true,
        });
      });

      it('throws NotFoundError when channel does not exist', async () => {
        prisma.salesChannel.findUnique.mockResolvedValue(null);

        await expect(service.assignShippingMethodsToChannel('ch-999', ['sm-1'])).rejects.toThrow(
          NotFoundError,
        );
        expect(prisma.shippingMethodSalesChannel.createMany).not.toHaveBeenCalled();
      });
    });

    describe('removeShippingMethodsFromChannel', () => {
      it('removes shipping methods and returns deleted count', async () => {
        prisma.salesChannel.findUnique.mockResolvedValue(mockChannel);
        prisma.shippingMethodSalesChannel.deleteMany.mockResolvedValue({ count: 2 });

        const result = await service.removeShippingMethodsFromChannel('ch-1', ['sm-1', 'sm-2']);

        expect(result).toBe(2);
        expect(prisma.salesChannel.findUnique).toHaveBeenCalledWith({ where: { id: 'ch-1' } });
        expect(prisma.shippingMethodSalesChannel.deleteMany).toHaveBeenCalledWith({
          where: { salesChannelId: 'ch-1', shippingMethodId: { in: ['sm-1', 'sm-2'] } },
        });
      });

      it('throws NotFoundError when channel does not exist', async () => {
        prisma.salesChannel.findUnique.mockResolvedValue(null);

        await expect(service.removeShippingMethodsFromChannel('ch-999', ['sm-1'])).rejects.toThrow(
          NotFoundError,
        );
        expect(prisma.shippingMethodSalesChannel.deleteMany).not.toHaveBeenCalled();
      });
    });
  });
});
