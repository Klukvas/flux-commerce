import { CategoriesService, CatalogError } from './categories.service';
import { CategoryCacheService } from './category-cache.service';
import { PrismaService } from '../../../common/database/prisma.service';

describe('CategoriesService', () => {
  let service: CategoriesService;
  let prisma: jest.Mocked<PrismaService>;
  let categoryCache: jest.Mocked<CategoryCacheService>;

  const mockCategory = {
    id: 'cat-1',
    slug: 'clothing',
    name: 'Clothing',
    description: 'All clothing',
    parentId: null,
    position: 0,
    metaTitle: null,
    metaDescription: null,
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    children: [],
  };

  beforeEach(() => {
    prisma = {
      category: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
      },
      $transaction: jest.fn((fn: (tx: unknown) => unknown) => fn(prisma)),
    } as unknown as jest.Mocked<PrismaService>;

    categoryCache = {
      getTree: jest.fn().mockResolvedValue(null),
      setTree: jest.fn().mockResolvedValue(undefined),
      getById: jest.fn().mockResolvedValue(null),
      getBySlug: jest.fn().mockResolvedValue(null),
      setOne: jest.fn().mockResolvedValue(undefined),
      invalidateAll: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<CategoryCacheService>;

    service = new CategoriesService(prisma, categoryCache);
  });

  describe('findAll', () => {
    it('should return top-level categories', async () => {
      (prisma.category.findMany as jest.Mock).mockResolvedValue([mockCategory]);

      const result = await service.findAll();
      expect(result).toHaveLength(1);
      expect(prisma.category.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { deletedAt: null, parentId: null },
        }),
      );
    });

    it('should return children of parent', async () => {
      (prisma.category.findMany as jest.Mock).mockResolvedValue([]);

      await service.findAll('cat-1');
      expect(prisma.category.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { deletedAt: null, parentId: 'cat-1' },
        }),
      );
    });

    it('should return cached categories on cache hit', async () => {
      (categoryCache.getTree as jest.Mock).mockResolvedValue([mockCategory]);

      const result = await service.findAll();
      expect(result).toEqual([mockCategory]);
      expect(prisma.category.findMany).not.toHaveBeenCalled();
    });

    it('should populate cache on cache miss', async () => {
      (prisma.category.findMany as jest.Mock).mockResolvedValue([mockCategory]);

      await service.findAll();
      expect(categoryCache.setTree).toHaveBeenCalledWith('root', [mockCategory]);
    });

    it('should include channel filter when channelId provided', async () => {
      (prisma.category.findMany as jest.Mock).mockResolvedValue([mockCategory]);

      await service.findAll(undefined, 'ch-1');
      expect(prisma.category.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            salesChannels: { some: { salesChannelId: 'ch-1' } },
          }),
        }),
      );
    });

    it('should omit channel filter when channelId is not provided', async () => {
      (prisma.category.findMany as jest.Mock).mockResolvedValue([mockCategory]);

      await service.findAll();
      const callArg = (prisma.category.findMany as jest.Mock).mock.calls[0][0];
      expect(callArg.where).not.toHaveProperty('salesChannels');
    });

    it('should use channelId-prefixed cache key when channelId provided', async () => {
      (prisma.category.findMany as jest.Mock).mockResolvedValue([mockCategory]);

      await service.findAll(undefined, 'ch-1');
      expect(categoryCache.getTree).toHaveBeenCalledWith('ch-1:root');
      expect(categoryCache.setTree).toHaveBeenCalledWith('ch-1:root', [mockCategory]);
    });
  });

  describe('findBySlug', () => {
    it('should find category by slug with children and parent', async () => {
      (prisma.category.findFirst as jest.Mock).mockResolvedValue(mockCategory);
      const result = await service.findBySlug('clothing');
      expect(result).toEqual(mockCategory);
      expect(prisma.category.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { slug: 'clothing', deletedAt: null },
        }),
      );
    });

    it('should return null for non-existent slug', async () => {
      (prisma.category.findFirst as jest.Mock).mockResolvedValue(null);
      const result = await service.findBySlug('missing');
      expect(result).toBeNull();
    });

    it('should return cached category on cache hit', async () => {
      (categoryCache.getBySlug as jest.Mock).mockResolvedValue(mockCategory);

      const result = await service.findBySlug('clothing');
      expect(result).toEqual(mockCategory);
      expect(prisma.category.findFirst).not.toHaveBeenCalled();
    });

    it('should populate cache on cache miss', async () => {
      (prisma.category.findFirst as jest.Mock).mockResolvedValue(mockCategory);

      await service.findBySlug('clothing');
      expect(categoryCache.setOne).toHaveBeenCalledWith('cat-1', 'clothing', mockCategory);
    });

    it('should include channel filter when channelId provided', async () => {
      (prisma.category.findFirst as jest.Mock).mockResolvedValue(mockCategory);

      await service.findBySlug('clothing', 'ch-1');
      expect(prisma.category.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            salesChannels: { some: { salesChannelId: 'ch-1' } },
          }),
        }),
      );
    });

    it('should omit channel filter when channelId is not provided', async () => {
      (prisma.category.findFirst as jest.Mock).mockResolvedValue(mockCategory);

      await service.findBySlug('clothing');
      const callArg = (prisma.category.findFirst as jest.Mock).mock.calls[0][0];
      expect(callArg.where).not.toHaveProperty('salesChannels');
    });

    it('should use channelId-prefixed cache key when channelId provided', async () => {
      (prisma.category.findFirst as jest.Mock).mockResolvedValue(mockCategory);

      await service.findBySlug('clothing', 'ch-1');
      expect(categoryCache.getBySlug).toHaveBeenCalledWith('ch-1:clothing');
      expect(categoryCache.setOne).toHaveBeenCalledWith('cat-1', 'ch-1:clothing', mockCategory);
    });
  });

  describe('findById', () => {
    it('should find category by id', async () => {
      (prisma.category.findFirst as jest.Mock).mockResolvedValue(mockCategory);
      const result = await service.findById('cat-1');
      expect(result).toEqual(mockCategory);
      expect(prisma.category.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'cat-1', deletedAt: null },
        }),
      );
    });

    it('should return null for non-existent id', async () => {
      (prisma.category.findFirst as jest.Mock).mockResolvedValue(null);
      const result = await service.findById('missing');
      expect(result).toBeNull();
    });

    it('should return cached category on cache hit', async () => {
      (categoryCache.getById as jest.Mock).mockResolvedValue(mockCategory);

      const result = await service.findById('cat-1');
      expect(result).toEqual(mockCategory);
      expect(prisma.category.findFirst).not.toHaveBeenCalled();
    });

    it('should populate cache on cache miss', async () => {
      (prisma.category.findFirst as jest.Mock).mockResolvedValue(mockCategory);

      await service.findById('cat-1');
      expect(categoryCache.setOne).toHaveBeenCalledWith('cat-1', 'clothing', mockCategory);
    });

    it('should include channel filter when channelId provided', async () => {
      (prisma.category.findFirst as jest.Mock).mockResolvedValue(mockCategory);

      await service.findById('cat-1', 'ch-1');
      expect(prisma.category.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            salesChannels: { some: { salesChannelId: 'ch-1' } },
          }),
        }),
      );
    });

    it('should omit channel filter when channelId is not provided', async () => {
      (prisma.category.findFirst as jest.Mock).mockResolvedValue(mockCategory);

      await service.findById('cat-1');
      const callArg = (prisma.category.findFirst as jest.Mock).mock.calls[0][0];
      expect(callArg.where).not.toHaveProperty('salesChannels');
    });

    it('should use channelId-prefixed cache key when channelId provided', async () => {
      (prisma.category.findFirst as jest.Mock).mockResolvedValue(mockCategory);

      await service.findById('cat-1', 'ch-1');
      expect(categoryCache.getById).toHaveBeenCalledWith('ch-1:cat-1');
      expect(categoryCache.setOne).toHaveBeenCalledWith('ch-1:cat-1', 'clothing', mockCategory);
    });
  });

  describe('create', () => {
    it('should create with auto-generated slug', async () => {
      (prisma.category.create as jest.Mock).mockResolvedValue(mockCategory);

      const result = await service.create({ name: 'Clothing' });
      expect(result).toEqual(mockCategory);
      expect(prisma.category.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ slug: 'clothing' }),
        }),
      );
    });

    it('should validate parent exists', async () => {
      (prisma.category.findFirst as jest.Mock).mockResolvedValue(null);

      await expect(service.create({ name: 'Sub', parentId: 'missing' })).rejects.toThrow(
        CatalogError,
      );
    });

    it('should invalidate cache after create', async () => {
      (prisma.category.create as jest.Mock).mockResolvedValue(mockCategory);

      await service.create({ name: 'Clothing' });
      expect(categoryCache.invalidateAll).toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('should update existing category', async () => {
      (prisma.category.findFirst as jest.Mock).mockResolvedValue(mockCategory);
      (prisma.category.update as jest.Mock).mockResolvedValue({ ...mockCategory, name: 'Updated' });

      const result = await service.update('cat-1', { name: 'Updated' });
      expect(result?.name).toBe('Updated');
    });

    it('should reject self-referencing parent', async () => {
      (prisma.category.findFirst as jest.Mock)
        .mockResolvedValueOnce(mockCategory)
        .mockResolvedValueOnce(mockCategory);

      await expect(service.update('cat-1', { parentId: 'cat-1' })).rejects.toThrow(
        'cannot be its own parent',
      );
    });

    it('should return null for non-existent category', async () => {
      (prisma.category.findFirst as jest.Mock).mockResolvedValue(null);

      const result = await service.update('missing', { name: 'test' });
      expect(result).toBeNull();
    });

    it('should detect circular reference in ancestor chain', async () => {
      const child = { ...mockCategory, id: 'cat-child', parentId: 'cat-1' };
      (prisma.category.findFirst as jest.Mock)
        .mockResolvedValueOnce(mockCategory) // existing category
        .mockResolvedValueOnce({ id: 'cat-grandchild', parentId: 'cat-1' }); // ancestor walk finds circular ref

      await expect(service.update('cat-1', { parentId: 'cat-grandchild' })).rejects.toThrow();
    });

    it('should throw when parent not found', async () => {
      (prisma.category.findFirst as jest.Mock)
        .mockResolvedValueOnce(mockCategory) // existing
        .mockResolvedValueOnce(null); // parent lookup fails

      await expect(service.update('cat-1', { parentId: 'nonexistent' })).rejects.toThrow(
        'Parent category not found',
      );
    });

    it('should invalidate cache after update', async () => {
      (prisma.category.findFirst as jest.Mock).mockResolvedValue(mockCategory);
      (prisma.category.update as jest.Mock).mockResolvedValue(mockCategory);

      await service.update('cat-1', { name: 'Updated' });
      expect(categoryCache.invalidateAll).toHaveBeenCalled();
    });
  });

  describe('delete', () => {
    it('should soft delete category without children', async () => {
      (prisma.category.findFirst as jest.Mock).mockResolvedValue(mockCategory);
      (prisma.category.count as jest.Mock).mockResolvedValue(0);
      (prisma.category.update as jest.Mock).mockResolvedValue({
        ...mockCategory,
        deletedAt: new Date(),
      });

      const result = await service.delete('cat-1');
      expect(result).toBe(true);
    });

    it('should throw if category has children', async () => {
      (prisma.category.findFirst as jest.Mock).mockResolvedValue(mockCategory);
      (prisma.category.count as jest.Mock).mockResolvedValue(2);

      await expect(service.delete('cat-1')).rejects.toThrow('children');
    });

    it('should return false for non-existent category', async () => {
      (prisma.category.findFirst as jest.Mock).mockResolvedValue(null);

      const result = await service.delete('missing');
      expect(result).toBe(false);
    });

    it('should invalidate cache after delete', async () => {
      (prisma.category.findFirst as jest.Mock).mockResolvedValue(mockCategory);
      (prisma.category.count as jest.Mock).mockResolvedValue(0);
      (prisma.category.update as jest.Mock).mockResolvedValue({
        ...mockCategory,
        deletedAt: new Date(),
      });

      await service.delete('cat-1');
      expect(categoryCache.invalidateAll).toHaveBeenCalled();
    });
  });
});
