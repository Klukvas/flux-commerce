import { Resolver, Query, Mutation, Args, Int, ResolveField, Parent } from '@nestjs/graphql';
import { Public } from '../../../common/decorators/public.decorator.js';
import { Roles } from '../../../common/decorators/roles.decorator.js';
import { ProductModel } from '../models/product.model.js';
import { ProductConnection } from '../models/product-connection.model.js';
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
import { CatalogError } from '../services/categories.service.js';
import { PriceRangeModel } from '../models/price-range.model.js';

@Resolver(() => ProductModel)
export class ProductsResolver {
  constructor(private readonly productsService: ProductsService) {}

  @Public()
  @Query(() => ProductConnection)
  async products(
    @Args('first', { type: () => Int, nullable: true, defaultValue: 20 }) first?: number,
    @Args('after', { nullable: true }) after?: string,
    @Args('filter', { nullable: true }) filter?: ProductFilterInput,
    @Args('sort', { nullable: true }) sort?: ProductSortInput,
  ): Promise<ProductConnection> {
    const result = await this.productsService.findAll(
      filter as Parameters<ProductsService['findAll']>[0],
      sort as Parameters<ProductsService['findAll']>[1],
      first ?? 20,
      after,
    );

    return {
      edges: result.edges.map((e) => ({
        node: e.node as unknown as ProductModel,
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
  ): Promise<ProductModel | null> {
    if (!slug && !id) {
      throw new Error('Either slug or id must be provided');
    }
    if (slug) {
      return this.productsService.findBySlug(slug) as Promise<ProductModel | null>;
    }
    return this.productsService.findById(id!) as Promise<ProductModel | null>;
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => CreateProductPayload)
  async createProduct(
    @Args('input') input: CreateProductInput,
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

    try {
      const product = await this.productsService.create(validation.data);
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

    try {
      const result = await this.productsService.update(id, validation.data);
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
  async publishProduct(@Args('id') id: string): Promise<typeof PublishProductPayload> {
    try {
      const result = await this.productsService.publish(id);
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
  async archiveProduct(@Args('id') id: string): Promise<typeof ArchiveProductPayload> {
    try {
      const result = await this.productsService.archive(id);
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
  async deleteProduct(@Args('id') id: string): Promise<typeof DeleteProductPayload> {
    const result = await this.productsService.delete(id);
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

    const amounts = allPrices.map((p) => p.amount);
    const currency = allPrices[0].currencyCode;

    return {
      min: { amount: Math.min(...amounts), currency },
      max: { amount: Math.max(...amounts), currency },
    };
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
