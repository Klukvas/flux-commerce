import { SearchIndexingProcessor } from './search-indexing.processor';
import { SearchIndexingService } from './search-indexing.service';
import { PrismaService } from '../../../common/database/prisma.service';
import type { Job } from 'bullmq';

describe('SearchIndexingProcessor', () => {
  let processor: SearchIndexingProcessor;
  let searchIndexingService: jest.Mocked<SearchIndexingService>;
  let prisma: jest.Mocked<PrismaService>;

  const createJob = (data: Record<string, unknown>, id = 'job-1'): Job =>
    ({ id, data }) as unknown as Job;

  beforeEach(() => {
    searchIndexingService = {
      indexProduct: jest.fn().mockResolvedValue(undefined),
      deleteProduct: jest.fn().mockResolvedValue(undefined),
      reindexAll: jest.fn().mockResolvedValue(50),
    } as unknown as jest.Mocked<SearchIndexingService>;

    prisma = {
      indexJob: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    } as unknown as jest.Mocked<PrismaService>;

    processor = new SearchIndexingProcessor(searchIndexingService, prisma);
  });

  describe('process', () => {
    it('should handle INDEX action and call indexProduct', async () => {
      const job = createJob({
        action: 'INDEX',
        entityType: 'product',
        entityId: 'prod-1',
      });

      await processor.process(job);

      expect(searchIndexingService.indexProduct).toHaveBeenCalledWith('prod-1');
      // Should update job status to PROCESSING and then COMPLETED
      expect(prisma.indexJob.updateMany).toHaveBeenCalledTimes(2);
      expect(prisma.indexJob.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'PROCESSING' }),
        }),
      );
      expect(prisma.indexJob.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'COMPLETED' }),
        }),
      );
    });

    it('should handle DELETE action and call deleteProduct', async () => {
      const job = createJob({
        action: 'DELETE',
        entityType: 'product',
        entityId: 'prod-2',
      });

      await processor.process(job);

      expect(searchIndexingService.deleteProduct).toHaveBeenCalledWith('prod-2');
    });

    it('should handle REINDEX_ALL action and call reindexAll', async () => {
      const job = createJob({
        action: 'REINDEX_ALL',
        entityType: 'product',
      });

      await processor.process(job);

      expect(searchIndexingService.reindexAll).toHaveBeenCalledTimes(1);
    });

    it('should throw when INDEX action is missing entityId', async () => {
      const job = createJob({
        action: 'INDEX',
        entityType: 'product',
      });

      await expect(processor.process(job)).rejects.toThrow(
        'entityId is required for INDEX action',
      );
    });

    it('should throw when DELETE action is missing entityId', async () => {
      const job = createJob({
        action: 'DELETE',
        entityType: 'product',
      });

      await expect(processor.process(job)).rejects.toThrow(
        'entityId is required for DELETE action',
      );
    });

    it('should throw for unknown action', async () => {
      const job = createJob({
        action: 'UNKNOWN',
        entityType: 'product',
      });

      await expect(processor.process(job)).rejects.toThrow('Unknown action');
    });

    it('should update job status to FAILED when processing throws', async () => {
      searchIndexingService.indexProduct.mockRejectedValue(
        new Error('Meilisearch unavailable'),
      );

      const job = createJob({
        action: 'INDEX',
        entityType: 'product',
        entityId: 'prod-fail',
      });

      await expect(processor.process(job)).rejects.toThrow('Meilisearch unavailable');

      expect(prisma.indexJob.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'FAILED',
            errorMessage: 'Meilisearch unavailable',
          }),
        }),
      );
    });

    it('should not throw when updateJobStatus fails', async () => {
      // First call (PROCESSING) fails, but the process should still continue
      (prisma.indexJob.updateMany as jest.Mock)
        .mockRejectedValueOnce(new Error('DB error'))
        .mockResolvedValue({ count: 1 });

      const job = createJob({
        action: 'REINDEX_ALL',
        entityType: 'product',
      });

      await expect(processor.process(job)).resolves.not.toThrow();
    });
  });
});
