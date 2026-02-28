import { Resolver, Query, Mutation, Args, Int } from '@nestjs/graphql';
import type { ZodError } from 'zod';
import { Public } from '../../../common/decorators/public.decorator.js';
import { Roles } from '../../../common/decorators/roles.decorator.js';
import { NotFoundError } from '../../../common/errors/not-found.error.js';
import { ValidationError } from '../../../common/errors/validation.error.js';
import { AttributeDefinitionModel } from '../models/attribute-definition.model.js';
import { AttributeDefinitionConnection } from '../models/attribute-definition-connection.model.js';
import {
  CreateAttributeDefinitionPayload,
  UpdateAttributeDefinitionPayload,
  DeleteAttributeDefinitionPayload,
  CreateAttributeOptionPayload,
  UpdateAttributeOptionPayload,
  DeleteAttributeOptionPayload,
} from '../models/attribute-payloads.model.js';
import {
  CreateAttributeDefinitionInput,
  createAttributeDefinitionSchema,
} from '../dto/create-attribute-definition.input.js';
import {
  UpdateAttributeDefinitionInput,
  updateAttributeDefinitionSchema,
} from '../dto/update-attribute-definition.input.js';
import {
  CreateAttributeOptionInput,
  createAttributeOptionSchema,
} from '../dto/create-attribute-option.input.js';
import {
  UpdateAttributeOptionInput,
  updateAttributeOptionSchema,
} from '../dto/update-attribute-option.input.js';
import { AttributeDefinitionsService } from '../services/attribute-definitions.service.js';

function toValidationPayload(error: ZodError) {
  return {
    message: 'Validation failed',
    code: 'VALIDATION_ERROR',
    fields: error.issues.map((i) => ({
      field: i.path.join('.'),
      message: i.message,
    })),
  };
}

function toValidationErrorPayload(error: ValidationError) {
  return {
    message: error.message,
    code: error.code,
    fields: error.fields.map((f) => ({ field: f.field, message: f.message })),
  };
}

function toNotFoundPayload(error: NotFoundError) {
  return {
    message: error.message,
    code: error.code,
    entity: error.entity,
    entityId: error.entityId,
  };
}

@Resolver(() => AttributeDefinitionModel)
export class AttributeDefinitionsResolver {
  constructor(private readonly definitionsService: AttributeDefinitionsService) {}

  @Public()
  @Query(() => AttributeDefinitionConnection)
  async attributeDefinitions(
    @Args('page', { type: () => Int, nullable: true, defaultValue: 1 }) page?: number,
    @Args('limit', { type: () => Int, nullable: true, defaultValue: 20 }) limit?: number,
  ): Promise<AttributeDefinitionConnection> {
    const actualPage = Math.max(1, page ?? 1);
    const actualLimit = Math.min(Math.max(1, limit ?? 20), 100);
    const result = await this.definitionsService.findAll(actualPage, actualLimit);

    return {
      definitions: result.definitions as unknown as AttributeDefinitionModel[],
      pageInfo: {
        total: result.total,
        page: actualPage,
        limit: actualLimit,
        hasNextPage: actualPage * actualLimit < result.total,
        hasPreviousPage: actualPage > 1,
      },
    };
  }

  @Public()
  @Query(() => AttributeDefinitionModel, { nullable: true })
  async attributeDefinition(
    @Args('id', { nullable: true }) id?: string,
    @Args('slug', { nullable: true }) slug?: string,
  ): Promise<AttributeDefinitionModel | null> {
    if (!id && !slug) {
      throw new Error('Either id or slug must be provided');
    }
    if (id) {
      return this.definitionsService.findById(id) as Promise<AttributeDefinitionModel | null>;
    }
    return this.definitionsService.findBySlug(slug!) as Promise<AttributeDefinitionModel | null>;
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => CreateAttributeDefinitionPayload)
  async createAttributeDefinition(
    @Args('input') input: CreateAttributeDefinitionInput,
  ): Promise<typeof CreateAttributeDefinitionPayload> {
    const validation = createAttributeDefinitionSchema.safeParse(input);
    if (!validation.success) {
      return toValidationPayload(validation.error);
    }

    try {
      const definition = await this.definitionsService.create(validation.data);
      return { definition: definition as unknown as AttributeDefinitionModel };
    } catch (error) {
      if (error instanceof ValidationError) return toValidationErrorPayload(error);
      throw error;
    }
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => UpdateAttributeDefinitionPayload)
  async updateAttributeDefinition(
    @Args('id') id: string,
    @Args('input') input: UpdateAttributeDefinitionInput,
  ): Promise<typeof UpdateAttributeDefinitionPayload> {
    const validation = updateAttributeDefinitionSchema.safeParse(input);
    if (!validation.success) {
      return toValidationPayload(validation.error);
    }

    const result = await this.definitionsService.update(id, validation.data);
    if (!result) {
      return {
        message: 'Attribute definition not found',
        code: 'NOT_FOUND',
        entity: 'AttributeDefinition',
        entityId: id,
      };
    }

    return { definition: result as unknown as AttributeDefinitionModel };
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => DeleteAttributeDefinitionPayload)
  async deleteAttributeDefinition(
    @Args('id') id: string,
  ): Promise<typeof DeleteAttributeDefinitionPayload> {
    try {
      const result = await this.definitionsService.delete(id);
      if (!result) {
        return {
          message: 'Attribute definition not found',
          code: 'NOT_FOUND',
          entity: 'AttributeDefinition',
          entityId: id,
        };
      }
      return { success: true };
    } catch (error) {
      if (error instanceof ValidationError) return toValidationErrorPayload(error);
      throw error;
    }
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => CreateAttributeOptionPayload)
  async createAttributeOption(
    @Args('definitionId') definitionId: string,
    @Args('input') input: CreateAttributeOptionInput,
  ): Promise<typeof CreateAttributeOptionPayload> {
    const validation = createAttributeOptionSchema.safeParse(input);
    if (!validation.success) {
      return toValidationPayload(validation.error);
    }

    try {
      const option = await this.definitionsService.createOption(definitionId, validation.data);
      return { option };
    } catch (error) {
      if (error instanceof NotFoundError) return toNotFoundPayload(error);
      if (error instanceof ValidationError) return toValidationErrorPayload(error);
      throw error;
    }
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => UpdateAttributeOptionPayload)
  async updateAttributeOption(
    @Args('id') id: string,
    @Args('input') input: UpdateAttributeOptionInput,
  ): Promise<typeof UpdateAttributeOptionPayload> {
    const validation = updateAttributeOptionSchema.safeParse(input);
    if (!validation.success) {
      return toValidationPayload(validation.error);
    }

    const result = await this.definitionsService.updateOption(id, validation.data);
    if (!result) {
      return {
        message: 'Attribute option not found',
        code: 'NOT_FOUND',
        entity: 'AttributeOption',
        entityId: id,
      };
    }

    return { option: result };
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => DeleteAttributeOptionPayload)
  async deleteAttributeOption(
    @Args('id') id: string,
  ): Promise<typeof DeleteAttributeOptionPayload> {
    try {
      const result = await this.definitionsService.deleteOption(id);
      if (!result) {
        return {
          message: 'Attribute option not found',
          code: 'NOT_FOUND',
          entity: 'AttributeOption',
          entityId: id,
        };
      }
      return { success: true };
    } catch (error) {
      if (error instanceof ValidationError) return toValidationErrorPayload(error);
      throw error;
    }
  }
}
