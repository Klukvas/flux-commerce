import { Resolver, Query, Mutation, Args } from '@nestjs/graphql';
import { Public } from '../../../common/decorators/public.decorator.js';
import { Roles } from '../../../common/decorators/roles.decorator.js';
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

  @Public()
  @Query(() => [CategoryModel])
  async categories(
    @Args('parentId', { nullable: true }) parentId?: string,
  ): Promise<CategoryModel[]> {
    return this.categoriesService.findAll(parentId) as Promise<CategoryModel[]>;
  }

  @Public()
  @Query(() => CategoryModel, { nullable: true })
  async category(@Args('slug') slug: string): Promise<CategoryModel | null> {
    return this.categoriesService.findBySlug(slug) as Promise<CategoryModel | null>;
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => CreateCategoryPayload)
  async createCategory(
    @Args('input') input: CreateCategoryInput,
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

    try {
      const category = await this.categoriesService.create(validation.data);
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

    try {
      const result = await this.categoriesService.update(id, validation.data);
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
  async deleteCategory(@Args('id') id: string): Promise<typeof DeleteCategoryPayload> {
    try {
      const result = await this.categoriesService.delete(id);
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
