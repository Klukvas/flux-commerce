import { Logger } from '@nestjs/common';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import type { Job } from 'bullmq';
import { QUEUE_NAMES } from '../../../common/queue/queue.constants.js';
import { MediaService } from './media.service.js';

@Processor(QUEUE_NAMES.CLEANUP)
export class MediaCleanupProcessor extends WorkerHost {
  private readonly logger = new Logger(MediaCleanupProcessor.name);

  constructor(private readonly mediaService: MediaService) {
    super();
  }

  async process(job: Job): Promise<void> {
    if (job.name !== 'cleanup-stale-media') return;

    const count = await this.mediaService.cleanupStale();
    this.logger.log(`Stale media cleanup complete: ${count} assets removed`);
  }
}
