import { Module } from '@nestjs/common';
import { QueueModule } from '../../common/queue/index.js';
import { SearchIndexingService } from './services/search-indexing.service.js';
import { SearchQueryService } from './services/search-query.service.js';
import { SearchIndexingProcessor } from './services/search-indexing.processor.js';
import { SearchEventListener } from './services/search-event.listener.js';
import { SearchResolver } from './resolvers/search.resolver.js';

@Module({
  imports: [QueueModule],
  providers: [
    SearchIndexingService,
    SearchQueryService,
    SearchIndexingProcessor,
    SearchEventListener,
    SearchResolver,
  ],
  exports: [SearchQueryService],
})
export class SearchIndexingModule {}
