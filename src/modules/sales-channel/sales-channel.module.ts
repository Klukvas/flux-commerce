import { Module } from '@nestjs/common';
import { SALES_CHANNEL_SERVICE } from '../../common/guards/sales-channel.guard.js';
import { SalesChannelService } from './services/sales-channel.service.js';
import { SalesChannelCacheService } from './services/sales-channel-cache.service.js';
import { SalesChannelResolver } from './resolvers/sales-channel.resolver.js';

@Module({
  providers: [
    SalesChannelService,
    SalesChannelCacheService,
    SalesChannelResolver,
    {
      provide: SALES_CHANNEL_SERVICE,
      useExisting: SalesChannelService,
    },
  ],
  exports: [SalesChannelService, SalesChannelCacheService, SALES_CHANNEL_SERVICE],
})
export class SalesChannelModule {}
