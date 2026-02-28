import { Injectable, type OnModuleInit, Logger } from '@nestjs/common';
import { MeiliSearch } from 'meilisearch';
import { AppConfigService } from '../config/config.service.js';

@Injectable()
export class SearchService implements OnModuleInit {
  private readonly logger = new Logger(SearchService.name);
  readonly client: MeiliSearch;

  constructor(private readonly config: AppConfigService) {
    this.client = new MeiliSearch({
      host: config.get('MEILISEARCH_HOST'),
      apiKey: config.get('MEILISEARCH_API_KEY'),
    });
  }

  async onModuleInit(): Promise<void> {
    try {
      const health = await this.client.health();
      this.logger.log(`Meilisearch connected, status: ${health.status}`);
    } catch (error) {
      this.logger.warn(
        `Meilisearch not available: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }
  }
}
