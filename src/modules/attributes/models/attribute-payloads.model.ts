import { ObjectType, Field, createUnionType } from '@nestjs/graphql';
import {
  GqlValidationError,
  GqlNotFoundError,
} from '../../../common/graphql/shared-payloads.model.js';
import { AttributeDefinitionModel } from './attribute-definition.model.js';
import { AttributeOptionModel } from './attribute-option.model.js';

// ── Success Types ──────────────────────────────────────────

@ObjectType()
export class CreateAttributeDefinitionSuccess {
  @Field(() => AttributeDefinitionModel)
  definition!: AttributeDefinitionModel;
}

@ObjectType()
export class UpdateAttributeDefinitionSuccess {
  @Field(() => AttributeDefinitionModel)
  definition!: AttributeDefinitionModel;
}

@ObjectType()
export class DeleteAttributeDefinitionSuccess {
  @Field(() => Boolean)
  success!: boolean;
}

@ObjectType()
export class CreateAttributeOptionSuccess {
  @Field(() => AttributeOptionModel)
  option!: AttributeOptionModel;
}

@ObjectType()
export class UpdateAttributeOptionSuccess {
  @Field(() => AttributeOptionModel)
  option!: AttributeOptionModel;
}

@ObjectType()
export class DeleteAttributeOptionSuccess {
  @Field(() => Boolean)
  success!: boolean;
}

// ── Union Types ────────────────────────────────────────────

export const CreateAttributeDefinitionPayload = createUnionType({
  name: 'CreateAttributeDefinitionPayload',
  types: () => [CreateAttributeDefinitionSuccess, GqlValidationError] as const,
  resolveType(value: { definition?: unknown; fields?: unknown[] }) {
    if ('definition' in value) return CreateAttributeDefinitionSuccess;
    return GqlValidationError;
  },
});

export const UpdateAttributeDefinitionPayload = createUnionType({
  name: 'UpdateAttributeDefinitionPayload',
  types: () => [UpdateAttributeDefinitionSuccess, GqlValidationError, GqlNotFoundError] as const,
  resolveType(value: { definition?: unknown; fields?: unknown[]; entity?: string }) {
    if ('definition' in value) return UpdateAttributeDefinitionSuccess;
    if ('fields' in value) return GqlValidationError;
    return GqlNotFoundError;
  },
});

export const DeleteAttributeDefinitionPayload = createUnionType({
  name: 'DeleteAttributeDefinitionPayload',
  types: () => [DeleteAttributeDefinitionSuccess, GqlValidationError, GqlNotFoundError] as const,
  resolveType(value: { success?: boolean; fields?: unknown[]; entity?: string }) {
    if ('success' in value) return DeleteAttributeDefinitionSuccess;
    if ('fields' in value) return GqlValidationError;
    return GqlNotFoundError;
  },
});

export const CreateAttributeOptionPayload = createUnionType({
  name: 'CreateAttributeOptionPayload',
  types: () => [CreateAttributeOptionSuccess, GqlValidationError, GqlNotFoundError] as const,
  resolveType(value: { option?: unknown; fields?: unknown[]; entity?: string }) {
    if ('option' in value) return CreateAttributeOptionSuccess;
    if ('fields' in value) return GqlValidationError;
    return GqlNotFoundError;
  },
});

export const UpdateAttributeOptionPayload = createUnionType({
  name: 'UpdateAttributeOptionPayload',
  types: () => [UpdateAttributeOptionSuccess, GqlValidationError, GqlNotFoundError] as const,
  resolveType(value: { option?: unknown; fields?: unknown[]; entity?: string }) {
    if ('option' in value) return UpdateAttributeOptionSuccess;
    if ('fields' in value) return GqlValidationError;
    return GqlNotFoundError;
  },
});

export const DeleteAttributeOptionPayload = createUnionType({
  name: 'DeleteAttributeOptionPayload',
  types: () => [DeleteAttributeOptionSuccess, GqlValidationError, GqlNotFoundError] as const,
  resolveType(value: { success?: boolean; fields?: unknown[]; entity?: string }) {
    if ('success' in value) return DeleteAttributeOptionSuccess;
    if ('fields' in value) return GqlValidationError;
    return GqlNotFoundError;
  },
});
