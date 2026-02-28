import { Global, Module } from '@nestjs/common';
import { SearchService } from './search.service.js';
import { SearchHealthIndicator } from './search.health.js';

@Global()
@Module({
  providers: [SearchService, SearchHealthIndicator],
  exports: [SearchService, SearchHealthIndicator],
})
export class SearchModule {}
