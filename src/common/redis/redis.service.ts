import { Injectable, type OnModuleDestroy, Logger } from '@nestjs/common';
import Redis from 'ioredis';
import { AppConfigService } from '../config/config.service.js';

@Injectable()
export class RedisService extends Redis implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);

  constructor(configService: AppConfigService) {
    super(configService.get('REDIS_URL'), {
      maxRetriesPerRequest: null,
    });

    this.on('connect', () => {
      this.logger.log('Redis connection established');
    });

    this.on('error', (err: Error) => {
      this.logger.error(`Redis connection error: ${err.message}`);
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.quit();
    this.logger.log('Redis connection closed');
  }
}
