import { Injectable } from '@nestjs/common';
import { HealthIndicator, type HealthIndicatorResult, HealthCheckError } from '@nestjs/terminus';
import { SearchService } from './search.service.js';

@Injectable()
export class SearchHealthIndicator extends HealthIndicator {
  constructor(private readonly search: SearchService) {
    super();
  }

  async isHealthy(key: string): Promise<HealthIndicatorResult> {
    const start = Date.now();
    try {
      const health = await this.search.client.health();
      const latencyMs = Date.now() - start;
      return this.getStatus(key, health.status === 'available', { latencyMs });
    } catch (error) {
      const result = this.getStatus(key, false, {
        message: error instanceof Error ? error.message : 'Unknown error',
      });
      throw new HealthCheckError('Meilisearch check failed', result);
    }
  }
}
