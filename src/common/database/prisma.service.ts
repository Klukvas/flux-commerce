import { Injectable, type OnModuleInit, type OnModuleDestroy, Logger } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { AppConfigService } from '../config/config.service.js';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor(private readonly config: AppConfigService) {
    super({
      datasourceUrl: config.get('DATABASE_URL'),
      log: config.isDevelopment
        ? [
            { level: 'query', emit: 'event' },
            { level: 'warn', emit: 'event' },
          ]
        : [{ level: 'warn', emit: 'event' }],
    });
  }

  async onModuleInit(): Promise<void> {
    const threshold = this.config.get('PRISMA_SLOW_QUERY_MS');

    // @ts-expect-error -- Prisma event types are not exposed on extended client
    this.$on('query', (event: { query: string; params: string; duration: number }) => {
      if (event.duration >= threshold) {
        this.logger.warn(
          `Slow query (${event.duration}ms): ${event.query} — params: ${event.params}`,
        );
      }
    });

    // @ts-expect-error -- Prisma event types are not exposed on extended client
    this.$on('warn', (event: { message: string }) => {
      this.logger.warn(`Prisma warning: ${event.message}`);
    });

    try {
      await this.$connect();
      this.logger.log('Database connection established');
    } catch (error) {
      this.logger.error(
        'Failed to connect to database',
        error instanceof Error ? error.stack : String(error),
      );
      throw error;
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
    this.logger.log('Database connection closed');
  }
}
