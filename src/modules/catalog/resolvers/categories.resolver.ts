import { Resolver, Query, Mutation, Args, ResolveField, Parent, Int } from '@nestjs/graphql';
import { Public } from '../../../common/decorators/public.decorator.js';
import { Roles } from '../../../common/decorators/roles.decorator.js';
import { CurrentUser } from '../../../common/decorators/current-user.decorator.js';
import { CurrentChannel } from '../../../common/decorators/current-channel.decorator.js';
import type { CachedChannelData } from '../../../common/graphql/gql-context.type.js';
import { getEffectiveChannelId } from '../../../common/utils/channel-scope.js';
import { CategoryModel } from '../models/category.model.js';
import {
  CreateCategoryPayload,
  UpdateCategoryPayload,
  DeleteCategoryPayload,
} from '../models/catalog-payloads.model.js';
import { CreateCategoryInput, createCategorySchema } from '../dto/create-category.input.js';
import { UpdateCategoryInput, updateCategorySchema } from '../dto/update-category.input.js';
import { CategoriesService, CatalogError } from '../services/categories.service.js';

@Resolver(() => CategoryModel)
export class CategoriesResolver {
  constructor(private readonly categoriesService: CategoriesService) {}

  @ResolveField(() => Int)
  productCount(@Parent() category: CategoryModel & { _count?: { products: number } }): number {
    return category._count?.products ?? 0;
  }

  @Public()
  @Query(() => [CategoryModel])
  async categories(
    @Args('parentId', { nullable: true }) parentId?: string,
    @CurrentChannel() channel?: CachedChannelData,
  ): Promise<CategoryModel[]> {
    return this.categoriesService.findAll(parentId, channel?.id) as Promise<CategoryModel[]>;
  }

  @Public()
  @Query(() => CategoryModel, { nullable: true })
  async category(
    @Args('slug') slug: string,
    @CurrentChannel() channel?: CachedChannelData,
  ): Promise<CategoryModel | null> {
    return this.categoriesService.findBySlug(slug, channel?.id) as Promise<CategoryModel | null>;
  }

  @Public()
  @Query(() => CategoryModel, { nullable: true })
  async categoryById(
    @Args('id') id: string,
    @CurrentChannel() channel?: CachedChannelData,
  ): Promise<CategoryModel | null> {
    return this.categoriesService.findById(id, channel?.id) as Promise<CategoryModel | null>;
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => CreateCategoryPayload)
  async createCategory(
    @Args('input') input: CreateCategoryInput,
    @CurrentUser() user?: { salesChannelId?: string | null },
    @CurrentChannel() channel?: CachedChannelData,
  ): Promise<typeof CreateCategoryPayload> {
    const validation = createCategorySchema.safeParse(input);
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
      const category = await this.categoriesService.create(validation.data, channelId);
      return { category: category as unknown as CategoryModel };
    } catch (error) {
      if (error instanceof CatalogError) {
        return {
          message: error.message,
          code: 'VALIDATION_ERROR',
          fields: [{ field: 'parentId', message: error.message }],
        };
      }
      throw error;
    }
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => UpdateCategoryPayload)
  async updateCategory(
    @Args('id') id: string,
    @Args('input') input: UpdateCategoryInput,
    @CurrentUser() user?: { salesChannelId?: string | null },
    @CurrentChannel() channel?: CachedChannelData,
  ): Promise<typeof UpdateCategoryPayload> {
    const validation = updateCategorySchema.safeParse(input);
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
      const result = await this.categoriesService.update(id, validation.data, channelId);
      if (!result) {
        return {
          message: 'Category not found',
          code: 'NOT_FOUND',
          entity: 'Category',
          entityId: id,
        };
      }
      return { category: result as unknown as CategoryModel };
    } catch (error) {
      if (error instanceof CatalogError) {
        return {
          message: error.message,
          code: 'VALIDATION_ERROR',
          fields: [{ field: 'parentId', message: error.message }],
        };
      }
      throw error;
    }
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => DeleteCategoryPayload)
  async deleteCategory(
    @Args('id') id: string,
    @CurrentUser() user?: { salesChannelId?: string | null },
    @CurrentChannel() channel?: CachedChannelData,
  ): Promise<typeof DeleteCategoryPayload> {
    const channelId = getEffectiveChannelId(user, channel?.id);

    try {
      const result = await this.categoriesService.delete(id, channelId);
      if (!result) {
        return {
          message: 'Category not found',
          code: 'NOT_FOUND',
          entity: 'Category',
          entityId: id,
        };
      }
      return { success: true };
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
}
