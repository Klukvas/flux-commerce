import { Module } from '@nestjs/common';
import { PricingModule } from '../pricing/index.js';
import { InventoryModule } from '../inventory/index.js';
import { QueueModule } from '../../common/queue/index.js';
import { CartService } from './services/cart.service.js';
import { CartCacheService } from './services/cart-cache.service.js';
import { CartCleanupProcessor } from './services/cart-cleanup.processor.js';
import { CartResolver, CartItemResolver } from './resolvers/cart.resolver.js';

@Module({
  imports: [PricingModule, InventoryModule, QueueModule],
  providers: [
    CartService,
    CartCacheService,
    CartCleanupProcessor,
    CartResolver,
    CartItemResolver,
  ],
  exports: [CartService],
})
export class CartModule {}
