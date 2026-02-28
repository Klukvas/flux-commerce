import { CategoriesService, CatalogError } from './categories.service';
import { PrismaService } from '../../../common/database/prisma.service';

describe('CategoriesService', () => {
  let service: CategoriesService;
  let prisma: jest.Mocked<PrismaService>;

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
    } as unknown as jest.Mocked<PrismaService>;

    service = new CategoriesService(prisma);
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
  });
});
