import { Resolver, Query, Mutation, Args, Int } from '@nestjs/graphql';
import { Roles } from '../../../common/decorators/roles.decorator.js';
import { BundleModel } from '../models/bundle.model.js';
import { BundleConnection } from '../models/bundle-connection.model.js';
import {
  CreateBundlePayload,
  UpdateBundlePayload,
  DeleteBundlePayload,
} from '../models/catalog-payloads.model.js';
import {
  CreateBundleInput,
  createBundleSchema,
  UpdateBundleInput,
  updateBundleSchema,
} from '../dto/bundle.input.js';
import { BundlesService } from '../services/bundles.service.js';

@Resolver(() => BundleModel)
export class BundlesResolver {
  constructor(private readonly bundlesService: BundlesService) {}

  @Roles('admin', 'superadmin')
  @Query(() => BundleConnection)
  async bundles(
    @Args('first', { type: () => Int, nullable: true, defaultValue: 20 }) first?: number,
    @Args('after', { nullable: true }) after?: string,
  ): Promise<BundleConnection> {
    const result = await this.bundlesService.findAll(first ?? 20, after);

    return {
      edges: result.edges.map((e) => ({
        node: e.node as unknown as BundleModel,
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
  @Query(() => BundleModel, { nullable: true })
  async bundle(@Args('id') id: string): Promise<BundleModel | null> {
    return this.bundlesService.findById(id) as Promise<BundleModel | null>;
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => CreateBundlePayload)
  async createBundle(@Args('input') input: CreateBundleInput): Promise<typeof CreateBundlePayload> {
    const validation = createBundleSchema.safeParse(input);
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

    const result = await this.bundlesService.create(validation.data);
    if ('error' in result) {
      return {
        message: 'A bundle with this slug already exists',
        code: 'VALIDATION_ERROR',
        fields: [{ field: 'slug', message: 'Slug is already taken' }],
      };
    }
    return { bundle: result as unknown as BundleModel };
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => UpdateBundlePayload)
  async updateBundle(
    @Args('id') id: string,
    @Args('input') input: UpdateBundleInput,
  ): Promise<typeof UpdateBundlePayload> {
    const validation = updateBundleSchema.safeParse(input);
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

    const result = await this.bundlesService.update(id, validation.data);
    if (!result) {
      return {
        message: 'Bundle not found',
        code: 'NOT_FOUND',
        entity: 'Bundle',
        entityId: id,
      };
    }
    return { bundle: result as unknown as BundleModel };
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => UpdateBundlePayload)
  async publishBundle(@Args('id') id: string): Promise<typeof UpdateBundlePayload> {
    const result = await this.bundlesService.publish(id);
    if (!result) {
      return {
        message: 'Bundle not found',
        code: 'NOT_FOUND',
        entity: 'Bundle',
        entityId: id,
      };
    }
    if ('error' in result) {
      return {
        message: 'Bundle can only be published from DRAFT status',
        code: 'VALIDATION_ERROR',
        fields: [{ field: 'status', message: 'Bundle can only be published from DRAFT status' }],
      };
    }
    return { bundle: result as unknown as BundleModel };
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => UpdateBundlePayload)
  async archiveBundle(@Args('id') id: string): Promise<typeof UpdateBundlePayload> {
    const result = await this.bundlesService.archive(id);
    if (!result) {
      return {
        message: 'Bundle not found',
        code: 'NOT_FOUND',
        entity: 'Bundle',
        entityId: id,
      };
    }
    if ('error' in result) {
      return {
        message: 'Bundle can only be archived from ACTIVE status',
        code: 'VALIDATION_ERROR',
        fields: [{ field: 'status', message: 'Bundle can only be archived from ACTIVE status' }],
      };
    }
    return { bundle: result as unknown as BundleModel };
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => DeleteBundlePayload)
  async deleteBundle(@Args('id') id: string): Promise<typeof DeleteBundlePayload> {
    const result = await this.bundlesService.delete(id);
    if (!result) {
      return {
        message: 'Bundle not found',
        code: 'NOT_FOUND',
        entity: 'Bundle',
        entityId: id,
      };
    }
    return { success: true };
  }
}
