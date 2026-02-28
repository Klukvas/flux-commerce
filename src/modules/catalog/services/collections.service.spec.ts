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
