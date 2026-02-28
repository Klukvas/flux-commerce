import { SearchResolver } from './search.resolver';
import { SearchQueryService } from '../services/search-query.service';
import { PrismaService } from '../../../common/database/prisma.service';
import type { Queue } from 'bullmq';

describe('SearchResolver', () => {
  let resolver: SearchResolver;
  let searchQueryService: jest.Mocked<SearchQueryService>;
  let prisma: jest.Mocked<PrismaService>;
  let queue: jest.Mocked<Queue>;

  const mockSearchResult = {
    hits: [
      { id: 'prod-1', name: 'Test Product', slug: 'test-product', score: 1.0 },
    ],
    totalHits: 1,
    page: 1,
    limit: 20,
    processingTimeMs: 5,
  };

  beforeEach(() => {
    searchQueryService = {
      searchProducts: jest.fn(),
      searchWithFallback: jest.fn(),
    } as unknown as jest.Mocked<SearchQueryService>;

    prisma = {
      indexJob: {
        create: jest.fn(),
      },
    } as unknown as jest.Mocked<PrismaService>;

    queue = {
      add: jest.fn(),
    } as unknown as jest.Mocked<Queue>;

    resolver = new SearchResolver(searchQueryService, prisma, queue);
  });

  // ── searchProducts query ──────────────────────────────────

  describe('searchProducts', () => {
    it('returns search result on valid input', async () => {
      searchQueryService.searchWithFallback.mockResolvedValue(mockSearchResult as never);

      const result = await resolver.searchProducts({
        query: 'test',
      } as never);

      expect(searchQueryService.searchWithFallback).toHaveBeenCalled();
      expect(result).toEqual(
        expect.objectContaining({ result: mockSearchResult }),
      );
    });

    it('passes filters and pagination to service', async () => {
      searchQueryService.searchWithFallback.mockResolvedValue(mockSearchResult as never);

      await resolver.searchProducts({
        query: 'shoes',
        filters: [{ field: 'category', values: ['footwear'] }],
        page: 2,
        limit: 10,
        sort: 'price:asc',
      } as never);

      expect(searchQueryService.searchWithFallback).toHaveBeenCalledWith(
        expect.objectContaining({
          query: 'shoes',
          page: 2,
          limit: 10,
          sort: 'price:asc',
        }),
      );
    });

    it('returns validation error for empty query', async () => {
      const result = await resolver.searchProducts({
        query: '',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Validation failed',
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'query' }),
          ]),
        }),
      );
      expect(searchQueryService.searchWithFallback).not.toHaveBeenCalled();
    });

    it('returns validation error for query exceeding 200 characters', async () => {
      const result = await resolver.searchProducts({
        query: 'a'.repeat(201),
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      );
    });

    it('returns validation error for limit > 100', async () => {
      const result = await resolver.searchProducts({
        query: 'test',
        limit: 101,
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      );
    });

    it('returns validation error for page < 1', async () => {
      const result = await resolver.searchProducts({
        query: 'test',
        page: 0,
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      );
    });
  });

  // ── reindexProducts mutation ──────────────────────────────

  describe('reindexProducts', () => {
    it('creates index job and queues reindex task', async () => {
      const mockJob = {
        id: 'job-1',
        entityType: 'product',
        action: 'REINDEX_ALL',
        status: 'PENDING',
      };
      (prisma.indexJob.create as jest.Mock).mockResolvedValue(mockJob);
      queue.add.mockResolvedValue({} as never);

      const result = await resolver.reindexProducts();

      expect(prisma.indexJob.create).toHaveBeenCalledWith({
        data: {
          entityType: 'product',
          action: 'REINDEX_ALL',
          status: 'PENDING',
        },
      });
      expect(queue.add).toHaveBeenCalledWith(
        'reindex-all',
        { entityType: 'product', action: 'REINDEX_ALL' },
        { jobId: 'job-1' },
      );
      expect(result).toEqual(
        expect.objectContaining({
          jobId: 'job-1',
          message: 'Reindex job has been queued successfully',
        }),
      );
    });
  });
});
