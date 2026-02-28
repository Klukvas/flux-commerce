import { Resolver, Mutation, Args } from '@nestjs/graphql';
import { Roles } from '../../../common/decorators/roles.decorator.js';
import { ProductVariantModel } from '../models/product-variant.model.js';
import {
  CreateVariantPayload,
  UpdateVariantPayload,
  DeleteVariantPayload,
} from '../models/catalog-payloads.model.js';
import { CreateVariantInput, createVariantSchema } from '../dto/create-variant.input.js';
import { UpdateVariantInput, updateVariantSchema } from '../dto/update-variant.input.js';
import { VariantsService } from '../services/variants.service.js';
import { CatalogError } from '../services/categories.service.js';

@Resolver(() => ProductVariantModel)
export class VariantsResolver {
  constructor(private readonly variantsService: VariantsService) {}

  @Roles('admin', 'superadmin')
  @Mutation(() => CreateVariantPayload)
  async createProductVariant(
    @Args('productId') productId: string,
    @Args('input') input: CreateVariantInput,
  ): Promise<typeof CreateVariantPayload> {
    const validation = createVariantSchema.safeParse(input);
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
      const variant = await this.variantsService.create(productId, validation.data);
      return { variant: this.mapVariant(variant) };
    } catch (error) {
      if (error instanceof CatalogError) {
        if (error.message.includes('not found')) {
          return {
            message: error.message,
            code: 'NOT_FOUND',
            entity: 'Product',
            entityId: productId,
          };
        }
        return {
          message: error.message,
          code: 'VALIDATION_ERROR',
          fields: [{ field: 'sku', message: error.message }],
        };
      }
      throw error;
    }
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => UpdateVariantPayload)
  async updateProductVariant(
    @Args('id') id: string,
    @Args('input') input: UpdateVariantInput,
  ): Promise<typeof UpdateVariantPayload> {
    const validation = updateVariantSchema.safeParse(input);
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
      const result = await this.variantsService.update(id, validation.data);
      if (!result) {
        return {
          message: 'Variant not found',
          code: 'NOT_FOUND',
          entity: 'ProductVariant',
          entityId: id,
        };
      }
      return { variant: this.mapVariant(result) };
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
  @Mutation(() => DeleteVariantPayload)
  async deleteProductVariant(@Args('id') id: string): Promise<typeof DeleteVariantPayload> {
    const result = await this.variantsService.delete(id);
    if (!result) {
      return {
        message: 'Variant not found',
        code: 'NOT_FOUND',
        entity: 'ProductVariant',
        entityId: id,
      };
    }
    return { success: true };
  }

  private mapVariant(variant: unknown): ProductVariantModel {
    const v = variant as Record<string, unknown>;
    const mapped = { ...v } as unknown as ProductVariantModel;

    if (Array.isArray(v['optionValues'])) {
      mapped.optionValues = (v['optionValues'] as { optionValue: unknown }[]).map(
        (ov) => ov.optionValue,
      ) as ProductVariantModel['optionValues'];
    }

    return mapped;
  }
}
