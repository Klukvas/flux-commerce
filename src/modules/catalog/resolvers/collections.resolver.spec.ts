import { CollectionsResolver } from './collections.resolver';
import { CollectionsService } from '../services/collections.service';

describe('CollectionsResolver', () => {
  let resolver: CollectionsResolver;
  let collectionsService: jest.Mocked<CollectionsService>;

  const mockCollection = {
    id: 'col-1',
    slug: 'new-arrivals',
    name: 'New Arrivals',
    description: 'Latest products',
  };

  beforeEach(() => {
    collectionsService = {
      findAll: jest.fn(),
      findBySlug: jest.fn(),
      findById: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    } as unknown as jest.Mocked<CollectionsService>;

    resolver = new CollectionsResolver(collectionsService);
  });

  describe('collections', () => {
    it('should return connection from service', async () => {
      const mockConnection = {
        edges: [{ node: mockCollection, cursor: 'cursor-1' }],
        totalCount: 1,
        hasNextPage: false,
        hasPreviousPage: false,
        startCursor: 'cursor-1',
        endCursor: 'cursor-1',
      };
      collectionsService.findAll.mockResolvedValue(mockConnection as never);

      const result = await resolver.collections(20, undefined);

      expect(result).toEqual({
        edges: [{ node: mockCollection, cursor: 'cursor-1' }],
        pageInfo: {
          hasNextPage: false,
          hasPreviousPage: false,
          startCursor: 'cursor-1',
          endCursor: 'cursor-1',
        },
        totalCount: 1,
      });
      expect(collectionsService.findAll).toHaveBeenCalledWith(20, undefined);
    });
  });

  describe('collection', () => {
    it('should delegate to service.findBySlug', async () => {
      collectionsService.findBySlug.mockResolvedValue(mockCollection as never);

      const result = await resolver.collection('new-arrivals');

      expect(result).toEqual(mockCollection);
      expect(collectionsService.findBySlug).toHaveBeenCalledWith('new-arrivals');
    });
  });

  describe('createCollection', () => {
    it('should return success payload with created collection', async () => {
      collectionsService.create.mockResolvedValue(mockCollection as never);

      const result = await resolver.createCollection({
        name: 'New Arrivals',
        description: 'Latest products',
      });

      expect(result).toEqual({ collection: mockCollection });
      expect(collectionsService.create).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'New Arrivals' }),
      );
    });

    it('should return validation error when name is empty', async () => {
      const result = await resolver.createCollection({
        name: '',
      });

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Validation failed',
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([expect.objectContaining({ field: 'name' })]),
        }),
      );
      expect(collectionsService.create).not.toHaveBeenCalled();
    });
  });

  describe('updateCollection', () => {
    it('should return success payload with updated collection', async () => {
      const updated = { ...mockCollection, name: 'Updated Arrivals' };
      collectionsService.update.mockResolvedValue(updated as never);

      const result = await resolver.updateCollection('col-1', {
        name: 'Updated Arrivals',
      });

      expect(result).toEqual({ collection: updated });
      expect(collectionsService.update).toHaveBeenCalledWith(
        'col-1',
        expect.objectContaining({ name: 'Updated Arrivals' }),
      );
    });

    it('should return NOT_FOUND when service returns null', async () => {
      collectionsService.update.mockResolvedValue(null);

      const result = await resolver.updateCollection('missing-id', {
        name: 'Updated',
      });

      expect(result).toEqual({
        message: 'Collection not found',
        code: 'NOT_FOUND',
        entity: 'Collection',
        entityId: 'missing-id',
      });
    });

    it('should return validation error when name is empty', async () => {
      const result = await resolver.updateCollection('col-1', { name: '' });

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Validation failed',
          code: 'VALIDATION_ERROR',
        }),
      );
      expect(collectionsService.update).not.toHaveBeenCalled();
    });
  });

  describe('deleteCollection', () => {
    it('should return success payload when deleted', async () => {
      collectionsService.delete.mockResolvedValue(true);

      const result = await resolver.deleteCollection('col-1');

      expect(result).toEqual({ success: true });
      expect(collectionsService.delete).toHaveBeenCalledWith('col-1');
    });

    it('should return NOT_FOUND when service returns false', async () => {
      collectionsService.delete.mockResolvedValue(false);

      const result = await resolver.deleteCollection('missing-id');

      expect(result).toEqual({
        message: 'Collection not found',
        code: 'NOT_FOUND',
        entity: 'Collection',
        entityId: 'missing-id',
      });
    });
  });
});
