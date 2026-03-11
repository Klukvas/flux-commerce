import { Resolver, Query, Mutation, Args, Int } from '@nestjs/graphql';
import { Public } from '../../../common/decorators/public.decorator.js';
import { Roles } from '../../../common/decorators/roles.decorator.js';
import { CollectionModel } from '../models/collection.model.js';
import { CollectionConnection } from '../models/collection-connection.model.js';
import {
  CreateCollectionPayload,
  UpdateCollectionPayload,
  DeleteCollectionPayload,
  AddProductToCollectionPayload,
  RemoveProductFromCollectionPayload,
} from '../models/catalog-payloads.model.js';
import { CreateCollectionInput, createCollectionSchema } from '../dto/create-collection.input.js';
import { UpdateCollectionInput, updateCollectionSchema } from '../dto/update-collection.input.js';
import { CollectionsService } from '../services/collections.service.js';

@Resolver(() => CollectionModel)
export class CollectionsResolver {
  constructor(private readonly collectionsService: CollectionsService) {}

  @Public()
  @Query(() => CollectionConnection)
  async collections(
    @Args('first', { type: () => Int, nullable: true, defaultValue: 20 }) first?: number,
    @Args('after', { nullable: true }) after?: string,
    @Args('search', { nullable: true }) search?: string,
  ): Promise<CollectionConnection> {
    const result = await this.collectionsService.findAll(first ?? 20, after, search);

    return {
      edges: result.edges.map((e) => ({
        node: e.node as unknown as CollectionModel,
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
  @Query(() => CollectionModel, { nullable: true })
  async collection(@Args('slug') slug: string): Promise<CollectionModel | null> {
    return this.collectionsService.findBySlug(slug) as Promise<CollectionModel | null>;
  }

  @Roles('admin', 'superadmin')
  @Query(() => CollectionModel, { nullable: true })
  async collectionById(@Args('id') id: string): Promise<CollectionModel | null> {
    const result = await this.collectionsService.findByIdWithProducts(id);
    if (!result) return null;

    return {
      ...result,
      products: result.products.map((pc) => pc.product),
    } as unknown as CollectionModel;
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => CreateCollectionPayload)
  async createCollection(
    @Args('input') input: CreateCollectionInput,
  ): Promise<typeof CreateCollectionPayload> {
    const validation = createCollectionSchema.safeParse(input);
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

    const collection = await this.collectionsService.create(validation.data);
    return { collection: collection as unknown as CollectionModel };
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => UpdateCollectionPayload)
  async updateCollection(
    @Args('id') id: string,
    @Args('input') input: UpdateCollectionInput,
  ): Promise<typeof UpdateCollectionPayload> {
    const validation = updateCollectionSchema.safeParse(input);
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

    const result = await this.collectionsService.update(id, validation.data);
    if (!result) {
      return {
        message: 'Collection not found',
        code: 'NOT_FOUND',
        entity: 'Collection',
        entityId: id,
      };
    }
    return { collection: result as unknown as CollectionModel };
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => AddProductToCollectionPayload)
  async addProductToCollection(
    @Args('collectionId') collectionId: string,
    @Args('productId') productId: string,
  ): Promise<typeof AddProductToCollectionPayload> {
    const result = await this.collectionsService.addProduct(collectionId, productId);
    if (!result) {
      return {
        message: 'Collection or product not found',
        code: 'NOT_FOUND',
        entity: 'ProductCollection',
        entityId: `${collectionId}:${productId}`,
      };
    }
    return { success: true };
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => RemoveProductFromCollectionPayload)
  async removeProductFromCollection(
    @Args('collectionId') collectionId: string,
    @Args('productId') productId: string,
  ): Promise<typeof RemoveProductFromCollectionPayload> {
    const result = await this.collectionsService.removeProduct(collectionId, productId);
    if (!result) {
      return {
        message: 'Product not in collection',
        code: 'NOT_FOUND',
        entity: 'ProductCollection',
        entityId: `${collectionId}:${productId}`,
      };
    }
    return { success: true };
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => DeleteCollectionPayload)
  async deleteCollection(@Args('id') id: string): Promise<typeof DeleteCollectionPayload> {
    const result = await this.collectionsService.delete(id);
    if (!result) {
      return {
        message: 'Collection not found',
        code: 'NOT_FOUND',
        entity: 'Collection',
        entityId: id,
      };
    }
    return { success: true };
  }
}
