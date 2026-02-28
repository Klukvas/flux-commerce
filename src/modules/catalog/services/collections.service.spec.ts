import { CollectionsService } from './collections.service';
import { PrismaService } from '../../../common/database/prisma.service';

describe('CollectionsService', () => {
  let service: CollectionsService;
  let prisma: jest.Mocked<PrismaService>;

  const mockCollection = {
    id: 'col-1',
    slug: 'new-arrivals',
    name: 'New Arrivals',
    description: 'Latest products',
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    prisma = {
      collection: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        count: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
    } as unknown as jest.Mocked<PrismaService>;

    service = new CollectionsService(prisma);
  });

  describe('findAll', () => {
    it('should return cursor-paginated results', async () => {
      (prisma.collection.findMany as jest.Mock).mockResolvedValue([mockCollection]);
      (prisma.collection.count as jest.Mock).mockResolvedValue(1);

      const result = await service.findAll(20);
      expect(result.edges).toHaveLength(1);
      expect(result.totalCount).toBe(1);
      expect(result.hasNextPage).toBe(false);
      expect(result.hasPreviousPage).toBe(false);
    });

    it('should detect hasNextPage when more items exist', async () => {
      const items = Array.from({ length: 3 }, (_, i) => ({
        ...mockCollection,
        id: `col-${i}`,
      }));
      (prisma.collection.findMany as jest.Mock).mockResolvedValue(items);
      (prisma.collection.count as jest.Mock).mockResolvedValue(5);

      const result = await service.findAll(2);
      expect(result.edges).toHaveLength(2);
      expect(result.hasNextPage).toBe(true);
    });

    it('should apply cursor filter when after is provided', async () => {
      (prisma.collection.findMany as jest.Mock).mockResolvedValue([mockCollection]);
      (prisma.collection.count as jest.Mock).mockResolvedValue(1);

      const validCursor = Buffer.from('id:some-id').toString('base64');
      const result = await service.findAll(20, validCursor);
      expect(prisma.collection.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: { gt: expect.any(String) },
          }),
        }),
      );
      expect(result.hasPreviousPage).toBe(true);
    });

    it('should return null cursors when no results', async () => {
      (prisma.collection.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.collection.count as jest.Mock).mockResolvedValue(0);

      const result = await service.findAll(20);
      expect(result.startCursor).toBeNull();
      expect(result.endCursor).toBeNull();
    });
  });

  describe('findBySlug', () => {
    it('should find collection by slug', async () => {
      (prisma.collection.findFirst as jest.Mock).mockResolvedValue(mockCollection);
      const result = await service.findBySlug('new-arrivals');
      expect(result).toEqual(mockCollection);
      expect(prisma.collection.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { slug: 'new-arrivals', deletedAt: null },
        }),
      );
    });

    it('should return null for non-existent slug', async () => {
      (prisma.collection.findFirst as jest.Mock).mockResolvedValue(null);
      const result = await service.findBySlug('missing');
      expect(result).toBeNull();
    });
  });

  describe('findById', () => {
    it('should find collection by id', async () => {
      (prisma.collection.findFirst as jest.Mock).mockResolvedValue(mockCollection);
      const result = await service.findById('col-1');
      expect(result).toEqual(mockCollection);
    });

    it('should return null for non-existent id', async () => {
      (prisma.collection.findFirst as jest.Mock).mockResolvedValue(null);
      const result = await service.findById('missing');
      expect(result).toBeNull();
    });
  });

  describe('create', () => {
    it('should create with auto-slug', async () => {
      (prisma.collection.create as jest.Mock).mockResolvedValue(mockCollection);

      const result = await service.create({ name: 'New Arrivals' });
      expect(result).toEqual(mockCollection);
      expect(prisma.collection.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ slug: 'new-arrivals' }),
        }),
      );
    });
  });

  describe('update', () => {
    it('should update collection fields', async () => {
      (prisma.collection.findFirst as jest.Mock).mockResolvedValue(mockCollection);
      (prisma.collection.update as jest.Mock).mockResolvedValue({
        ...mockCollection,
        name: 'Updated',
      });

      const result = await service.update('col-1', { name: 'Updated' });
      expect(result?.name).toBe('Updated');
    });

    it('should return null for non-existent collection', async () => {
      (prisma.collection.findFirst as jest.Mock).mockResolvedValue(null);
      const result = await service.update('missing', { name: 'Updated' });
      expect(result).toBeNull();
    });

    it('should update description when provided', async () => {
      (prisma.collection.findFirst as jest.Mock).mockResolvedValue(mockCollection);
      (prisma.collection.update as jest.Mock).mockResolvedValue({
        ...mockCollection,
        description: 'New desc',
      });

      const result = await service.update('col-1', { description: 'New desc' });
      expect(prisma.collection.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ description: 'New desc' }),
        }),
      );
      expect(result?.description).toBe('New desc');
    });
  });

  describe('delete', () => {
    it('should soft delete collection', async () => {
      (prisma.collection.findFirst as jest.Mock).mockResolvedValue(mockCollection);
      (prisma.collection.update as jest.Mock).mockResolvedValue({
        ...mockCollection,
        deletedAt: new Date(),
      });

      const result = await service.delete('col-1');
      expect(result).toBe(true);
    });

    it('should return false for non-existent collection', async () => {
      (prisma.collection.findFirst as jest.Mock).mockResolvedValue(null);

      const result = await service.delete('missing');
      expect(result).toBe(false);
    });
  });
});
