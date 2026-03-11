import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import type { Queue } from 'bullmq';
import { QUEUE_NAMES } from '../../../common/queue/queue.constants.js';

const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

@Injectable()
export class MediaCleanupScheduler implements OnModuleInit {
  private readonly logger = new Logger(MediaCleanupScheduler.name);

  constructor(
    @InjectQueue(QUEUE_NAMES.CLEANUP) private readonly cleanupQueue: Queue,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.cleanupQueue.upsertJobScheduler(
      'cleanup-stale-media',
      { every: SIX_HOURS_MS },
      { name: 'cleanup-stale-media' },
    );
    this.logger.log('Registered stale media cleanup scheduler (every 6h)');
  }
}
