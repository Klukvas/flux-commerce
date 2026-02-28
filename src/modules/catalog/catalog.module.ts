import { Module } from '@nestjs/common';
import { AttributesModule } from '../attributes/attributes.module.js';
import { ProductsService } from './services/products.service.js';
import { VariantsService } from './services/variants.service.js';
import { CategoriesService } from './services/categories.service.js';
import { CollectionsService } from './services/collections.service.js';
import { MediaService } from './services/media.service.js';
import { ProductsResolver } from './resolvers/products.resolver.js';
import { VariantsResolver } from './resolvers/variants.resolver.js';
import { CategoriesResolver } from './resolvers/categories.resolver.js';
import { CollectionsResolver } from './resolvers/collections.resolver.js';
import { MediaResolver } from './resolvers/media.resolver.js';

@Module({
  imports: [AttributesModule],
  providers: [
    ProductsService,
    VariantsService,
    CategoriesService,
    CollectionsService,
    MediaService,
    ProductsResolver,
    VariantsResolver,
    CategoriesResolver,
    CollectionsResolver,
    MediaResolver,
  ],
  exports: [ProductsService, CategoriesService, CollectionsService],
})
export class CatalogModule {}
