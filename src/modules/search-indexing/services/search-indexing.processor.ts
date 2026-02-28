import { Logger } from '@nestjs/common';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import type { Job } from 'bullmq';
import { QUEUE_NAMES } from '../../../common/queue/queue.constants.js';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { SearchIndexingService } from './search-indexing.service.js';

interface IndexJobData {
  readonly entityType: string;
  readonly entityId?: string;
  readonly action: 'INDEX' | 'DELETE' | 'REINDEX_ALL';
}

@Processor(QUEUE_NAMES.SEARCH_INDEXING)
export class SearchIndexingProcessor extends WorkerHost {
  private readonly logger = new Logger(SearchIndexingProcessor.name);

  constructor(
    private readonly searchIndexingService: SearchIndexingService,
    private readonly prisma: PrismaService,
  ) {
    super();
  }

  async process(job: Job<IndexJobData>): Promise<void> {
    const { action, entityId } = job.data;

    this.logger.log(`Processing search indexing job: ${action} (jobId: ${job.id})`);

    await this.updateJobStatus(job.id as string, 'PROCESSING');

    try {
      switch (action) {
        case 'INDEX': {
          if (!entityId) {
            throw new Error('entityId is required for INDEX action');
          }
          await this.searchIndexingService.indexProduct(entityId);
          break;
        }
        case 'DELETE': {
          if (!entityId) {
            throw new Error('entityId is required for DELETE action');
          }
          await this.searchIndexingService.deleteProduct(entityId);
          break;
        }
        case 'REINDEX_ALL': {
          const count = await this.searchIndexingService.reindexAll();
          this.logger.log(`Reindex completed: ${count} products indexed`);
          break;
        }
        default: {
          throw new Error(`Unknown action: ${String(action)}`);
        }
      }

      await this.updateJobStatus(job.id as string, 'COMPLETED');
      this.logger.log(`Search indexing job completed: ${action} (jobId: ${job.id})`);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      await this.updateJobStatus(job.id as string, 'FAILED', errorMessage);
      this.logger.error(`Search indexing job failed: ${action} (jobId: ${job.id})`, errorMessage);
      throw error;
    }
  }

  private async updateJobStatus(
    jobId: string,
    status: 'PROCESSING' | 'COMPLETED' | 'FAILED',
    errorMessage?: string,
  ): Promise<void> {
    try {
      await this.prisma.indexJob.updateMany({
        where: { id: jobId },
        data: {
          status,
          ...(status === 'PROCESSING' && { startedAt: new Date() }),
          ...(status === 'COMPLETED' && { completedAt: new Date() }),
          ...(status === 'FAILED' && { completedAt: new Date(), errorMessage }),
        },
      });
    } catch (error) {
      this.logger.warn(
        `Failed to update IndexJob status: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }
  }
}
