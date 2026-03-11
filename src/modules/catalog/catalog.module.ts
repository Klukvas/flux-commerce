import { Module } from '@nestjs/common';
import { AttributesModule } from '../attributes/attributes.module.js';
import { QueueModule } from '../../common/queue/index.js';
import { ProductsService } from './services/products.service.js';
import { VariantsService } from './services/variants.service.js';
import { CategoriesService } from './services/categories.service.js';
import { CollectionsService } from './services/collections.service.js';
import { MediaService } from './services/media.service.js';
import { ProductCacheService } from './services/product-cache.service.js';
import { CategoryCacheService } from './services/category-cache.service.js';
import { CatalogCacheListener } from './services/catalog-cache.listener.js';
import { MediaCleanupProcessor } from './services/media-cleanup.processor.js';
import { MediaCleanupScheduler } from './services/media-cleanup.scheduler.js';
import { ProductsResolver } from './resolvers/products.resolver.js';
import { VariantsResolver } from './resolvers/variants.resolver.js';
import { CategoriesResolver } from './resolvers/categories.resolver.js';
import { CollectionsResolver } from './resolvers/collections.resolver.js';
import { MediaResolver } from './resolvers/media.resolver.js';
import { BundlesService } from './services/bundles.service.js';
import { BundlesResolver } from './resolvers/bundles.resolver.js';

@Module({
  imports: [AttributesModule, QueueModule],
  providers: [
    ProductCacheService,
    CategoryCacheService,
    CatalogCacheListener,
    MediaCleanupProcessor,
    MediaCleanupScheduler,
    ProductsService,
    VariantsService,
    CategoriesService,
    CollectionsService,
    MediaService,
    BundlesService,
    ProductsResolver,
    VariantsResolver,
    CategoriesResolver,
    CollectionsResolver,
    MediaResolver,
    BundlesResolver,
  ],
  exports: [ProductsService, CategoriesService, CollectionsService, BundlesService],
})
export class CatalogModule {}
