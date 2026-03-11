import { Resolver, Query, Mutation, Args, Int, ResolveField, Parent } from '@nestjs/graphql';
import { Public } from '../../../common/decorators/public.decorator.js';
import { Roles } from '../../../common/decorators/roles.decorator.js';
import { CurrentUser } from '../../../common/decorators/current-user.decorator.js';
import { CurrentChannel } from '../../../common/decorators/current-channel.decorator.js';
import type { CachedChannelData } from '../../../common/graphql/gql-context.type.js';
import { getEffectiveChannelId } from '../../../common/utils/channel-scope.js';
import { ProductModel } from '../models/product.model.js';
import { ProductVariantModel } from '../models/product-variant.model.js';
import type { ProductVariant } from '@prisma/client';
import { ProductConnection } from '../models/product-connection.model.js';
import { CatalogVariantConnection } from '../models/catalog-variant-connection.model.js';
import {
  CatalogVariantFilterInput,
  CatalogVariantSortInput,
} from '../dto/catalog-variant-filter.input.js';
import {
  CreateProductPayload,
  UpdateProductPayload,
  PublishProductPayload,
  ArchiveProductPayload,
  DeleteProductPayload,
} from '../models/catalog-payloads.model.js';
import { CreateProductInput, createProductSchema } from '../dto/create-product.input.js';
import { UpdateProductInput, updateProductSchema } from '../dto/update-product.input.js';
import { ProductFilterInput } from '../dto/product-filter.input.js';
import { ProductSortInput } from '../dto/product-sort.input.js';
import { ProductsService } from '../services/products.service.js';
import { VariantsService } from '../services/variants.service.js';
import { CatalogError } from '../services/categories.service.js';
import { PriceRangeModel } from '../models/price-range.model.js';

@Resolver(() => ProductModel)
export class ProductsResolver {
  constructor(
    private readonly productsService: ProductsService,
    private readonly variantsService: VariantsService,
  ) {}

  @Public()
  @Query(() => ProductConnection)
  async products(
    @Args('first', { type: () => Int, nullable: true, defaultValue: 20 }) first?: number,
    @Args('after', { nullable: true }) after?: string,
    @Args('filter', { nullable: true }) filter?: ProductFilterInput,
    @Args('sort', { nullable: true }) sort?: ProductSortInput,
    @CurrentChannel() channel?: CachedChannelData,
  ): Promise<ProductConnection> {
    const result = await this.productsService.findAll(
      filter as Parameters<ProductsService['findAll']>[0],
      sort as Parameters<ProductsService['findAll']>[1],
      first ?? 20,
      after,
      channel?.id,
    );

    return {
      edges: result.edges.map((e) => ({
        node: this.mapProduct(e.node),
        cursor: e.cursor,
      })),
      pageInfo: {
        hasNextPage: result.hasNextPage,
        hasPreviousPage: result.hasPreviousPage,
        startCursor: result.startCursor,
        endCursor: result.endCursor,
      },
      totalCount: result.totalCount,
    };
  }

  @Public()
  @Query(() => ProductModel, { nullable: true })
  async product(
    @Args('slug', { nullable: true }) slug?: string,
    @Args('id', { nullable: true }) id?: string,
    @CurrentChannel() channel?: CachedChannelData,
  ): Promise<ProductModel | null> {
    if (!slug && !id) {
      throw new Error('Either slug or id must be provided');
    }
    const product = slug
      ? await this.productsService.findBySlug(slug, channel?.id)
      : await this.productsService.findById(id!, channel?.id);
    return product ? this.mapProduct(product) : null;
  }

  @Public()
  @Query(() => CatalogVariantConnection)
  async catalogVariants(
    @Args('first', { type: () => Int, nullable: true, defaultValue: 20 }) first?: number,
    @Args('after', { nullable: true }) after?: string,
    @Args('filter', { nullable: true }) filter?: CatalogVariantFilterInput,
    @Args('sort', { nullable: true }) sort?: CatalogVariantSortInput,
    @CurrentChannel() channel?: CachedChannelData,
  ): Promise<CatalogVariantConnection> {
    const result = await this.variantsService.findAllPublic(
      filter as Parameters<VariantsService['findAllPublic']>[0],
      sort as Parameters<VariantsService['findAllPublic']>[1],
      first ?? 20,
      after,
      channel?.id,
    );

    return {
      edges: result.edges.map((e) => ({
        node: this.mapCatalogVariant(e.node),
        cursor: e.cursor,
      })),
      pageInfo: {
        hasNextPage: result.hasNextPage,
        hasPreviousPage: result.hasPreviousPage,
        startCursor: result.startCursor,
        endCursor: result.endCursor,
      },
      totalCount: result.totalCount,
    };
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => CreateProductPayload)
  async createProduct(
    @Args('input') input: CreateProductInput,
    @CurrentUser() user?: { salesChannelId?: string | null },
    @CurrentChannel() channel?: CachedChannelData,
  ): Promise<typeof CreateProductPayload> {
    const validation = createProductSchema.safeParse(input);
    if (!validation.success) {
      return {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        fields: validation.error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      };
    }

    const channelId = getEffectiveChannelId(user, channel?.id);

    try {
      const product = await this.productsService.create(validation.data, channelId);
      return { product: this.mapProduct(product) };
    } catch (error) {
      if (error instanceof CatalogError) {
        return {
          message: error.message,
          code: 'VALIDATION_ERROR',
          fields: [{ field: 'name', message: error.message }],
        };
      }
      throw error;
    }
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => UpdateProductPayload)
  async updateProduct(
    @Args('id') id: string,
    @Args('input') input: UpdateProductInput,
    @CurrentUser() user?: { salesChannelId?: string | null },
    @CurrentChannel() channel?: CachedChannelData,
  ): Promise<typeof UpdateProductPayload> {
    const validation = updateProductSchema.safeParse(input);
    if (!validation.success) {
      return {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        fields: validation.error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      };
    }

    const channelId = getEffectiveChannelId(user, channel?.id);

    try {
      const result = await this.productsService.update(id, validation.data, channelId);
      if (!result) {
        return {
          message: 'Product not found',
          code: 'NOT_FOUND',
          entity: 'Product',
          entityId: id,
        };
      }
      return { product: this.mapProduct(result) };
    } catch (error) {
      if (error instanceof CatalogError) {
        return {
          message: error.message,
          code: 'VALIDATION_ERROR',
          fields: [{ field: 'id', message: error.message }],
        };
      }
      throw error;
    }
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => PublishProductPayload)
  async publishProduct(
    @Args('id') id: string,
    @CurrentUser() user?: { salesChannelId?: string | null },
    @CurrentChannel() channel?: CachedChannelData,
  ): Promise<typeof PublishProductPayload> {
    const channelId = getEffectiveChannelId(user, channel?.id);
    try {
      const result = await this.productsService.publish(id, channelId);
      if (!result) {
        return {
          message: 'Product not found',
          code: 'NOT_FOUND',
          entity: 'Product',
          entityId: id,
        };
      }
      return { product: this.mapProduct(result) };
    } catch (error) {
      if (error instanceof CatalogError) {
        return {
          message: error.message,
          code: 'VALIDATION_ERROR',
          fields: [{ field: 'status', message: error.message }],
        };
      }
      throw error;
    }
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => ArchiveProductPayload)
  async archiveProduct(
    @Args('id') id: string,
    @CurrentUser() user?: { salesChannelId?: string | null },
    @CurrentChannel() channel?: CachedChannelData,
  ): Promise<typeof ArchiveProductPayload> {
    const channelId = getEffectiveChannelId(user, channel?.id);
    try {
      const result = await this.productsService.archive(id, channelId);
      if (!result) {
        return {
          message: 'Product not found',
          code: 'NOT_FOUND',
          entity: 'Product',
          entityId: id,
        };
      }
      return { product: this.mapProduct(result) };
    } catch (error) {
      if (error instanceof CatalogError) {
        return {
          message: error.message,
          code: 'VALIDATION_ERROR',
          fields: [{ field: 'status', message: error.message }],
        };
      }
      throw error;
    }
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => DeleteProductPayload)
  async deleteProduct(
    @Args('id') id: string,
    @CurrentUser() user?: { salesChannelId?: string | null },
    @CurrentChannel() channel?: CachedChannelData,
  ): Promise<typeof DeleteProductPayload> {
    const channelId = getEffectiveChannelId(user, channel?.id);
    const result = await this.productsService.delete(id, channelId);
    if (!result) {
      return {
        message: 'Product not found',
        code: 'NOT_FOUND',
        entity: 'Product',
        entityId: id,
      };
    }
    return { success: true };
  }

  @ResolveField(() => PriceRangeModel, { nullable: true })
  priceRange(@Parent() product: ProductModel): PriceRangeModel | null {
    const variants = product.variants ?? [];
    const allPrices = variants.flatMap((v) => v.prices ?? []);
    if (allPrices.length === 0) return null;

    // Group by currency to avoid mixing currencies in min/max calculation
    const byCurrency = new Map<string, number[]>();
    for (const p of allPrices) {
      const amounts = byCurrency.get(p.currencyCode);
      if (amounts) {
        amounts.push(p.amount);
      } else {
        byCurrency.set(p.currencyCode, [p.amount]);
      }
    }

    // Use the currency with the most prices (primary currency)
    let primaryCurrency = '';
    let maxCount = 0;
    for (const [currency, amounts] of byCurrency) {
      if (amounts.length > maxCount) {
        maxCount = amounts.length;
        primaryCurrency = currency;
      }
    }

    const amounts = byCurrency.get(primaryCurrency)!;
    return {
      min: { amount: Math.min(...amounts), currency: primaryCurrency },
      max: { amount: Math.max(...amounts), currency: primaryCurrency },
    };
  }

  private mapCatalogVariant(
    variant: ProductVariant & {
      optionValues?: Array<{ optionValue: unknown }>;
      product?: Record<string, unknown> & {
        categories?: Array<{ category: unknown }>;
        collections?: Array<{ collection: unknown }>;
      };
    },
  ): ProductVariantModel {
    const mapped: Record<string, unknown> = { ...variant };

    // Map option values from join table
    if (Array.isArray(variant.optionValues)) {
      mapped['optionValues'] = variant.optionValues.map((ov) => ov.optionValue);
    }

    // Map product relations (categories/collections from join tables)
    if (variant.product) {
      const p = variant.product;
      const mappedProduct: Record<string, unknown> = { ...p };

      if (Array.isArray(p.categories)) {
        mappedProduct['categories'] = p.categories.map((pc) => pc.category);
      }
      if (Array.isArray(p.collections)) {
        mappedProduct['collections'] = p.collections.map((pc) => pc.collection);
      }

      mapped['product'] = mappedProduct;
    }

    return mapped as unknown as ProductVariantModel;
  }

  private mapProduct(product: unknown): ProductModel {
    const p = product as Record<string, unknown>;
    const mapped = { ...p } as unknown as ProductModel;

    // Map category/collection join table relations
    if (Array.isArray(p['categories'])) {
      mapped.categories = (p['categories'] as { category: unknown }[]).map(
        (pc) => pc.category,
      ) as ProductModel['categories'];
    }
    if (Array.isArray(p['collections'])) {
      mapped.collections = (p['collections'] as { collection: unknown }[]).map(
        (pc) => pc.collection,
      ) as ProductModel['collections'];
    }

    // Map variant option values from join table
    if (Array.isArray(p['variants'])) {
      mapped.variants = (p['variants'] as Record<string, unknown>[]).map((v) => {
        const variant = { ...v } as Record<string, unknown>;
        if (Array.isArray(v['optionValues'])) {
          variant['optionValues'] = (v['optionValues'] as { optionValue: unknown }[]).map(
            (ov) => ov.optionValue,
          );
        }
        return variant;
      }) as unknown as ProductModel['variants'];
    }

    return mapped;
  }
}
