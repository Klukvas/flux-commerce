import { ObjectType, Field, createUnionType } from '@nestjs/graphql';
import {
  GqlValidationError,
  GqlNotFoundError,
} from '../../../common/graphql/shared-payloads.model.js';
import {
  SalesChannelModel,
  CreatedApiKeyModel,
  SalesChannelApiKeyModel,
} from './sales-channel.model.js';

// ── Assignment Payload ────────────────────────────────────

@ObjectType()
export class AssignChannelSuccess {
  @Field(() => Number)
  assignedCount!: number;
}

export const AssignChannelPayload = createUnionType({
  name: 'AssignChannelPayload',
  types: () => [AssignChannelSuccess, GqlNotFoundError, GqlValidationError] as const,
  resolveType(value: { assignedCount?: number; entity?: string; fields?: unknown[] }) {
    if ('assignedCount' in value) return AssignChannelSuccess;
    if ('fields' in value) return GqlValidationError;
    return GqlNotFoundError;
  },
});

// ── Channel Mutation Successes ─────────────────────────────

@ObjectType()
export class CreateSalesChannelSuccess {
  @Field(() => SalesChannelModel)
  salesChannel!: SalesChannelModel;
}

@ObjectType()
export class UpdateSalesChannelSuccess {
  @Field(() => SalesChannelModel)
  salesChannel!: SalesChannelModel;
}

@ObjectType()
export class DeleteSalesChannelSuccess {
  @Field(() => SalesChannelModel)
  salesChannel!: SalesChannelModel;
}

// ── Key Mutation Successes ─────────────────────────────────

@ObjectType()
export class CreateApiKeySuccess {
  @Field(() => CreatedApiKeyModel)
  result!: CreatedApiKeyModel;
}

@ObjectType()
export class RevokeApiKeySuccess {
  @Field(() => SalesChannelApiKeyModel)
  apiKey!: SalesChannelApiKeyModel;
}

// ── Sales Channel Error ───────────────────────────────────

@ObjectType()
export class GqlSalesChannelError {
  @Field(() => String)
  message!: string;

  @Field(() => String)
  code!: string;
}

// ── Union Payloads ─────────────────────────────────────────

export const CreateSalesChannelPayload = createUnionType({
  name: 'CreateSalesChannelPayload',
  types: () => [CreateSalesChannelSuccess, GqlValidationError] as const,
  resolveType(value: { salesChannel?: unknown; fields?: unknown[] }) {
    if ('salesChannel' in value) return CreateSalesChannelSuccess;
    return GqlValidationError;
  },
});

export const UpdateSalesChannelPayload = createUnionType({
  name: 'UpdateSalesChannelPayload',
  types: () => [UpdateSalesChannelSuccess, GqlValidationError, GqlNotFoundError] as const,
  resolveType(value: { salesChannel?: unknown; fields?: unknown[]; entity?: string }) {
    if ('salesChannel' in value) return UpdateSalesChannelSuccess;
    if ('fields' in value) return GqlValidationError;
    return GqlNotFoundError;
  },
});

export const DeleteSalesChannelPayload = createUnionType({
  name: 'DeleteSalesChannelPayload',
  types: () => [DeleteSalesChannelSuccess, GqlNotFoundError] as const,
  resolveType(value: { salesChannel?: unknown; entity?: string }) {
    if ('salesChannel' in value) return DeleteSalesChannelSuccess;
    return GqlNotFoundError;
  },
});

export const CreateApiKeyPayload = createUnionType({
  name: 'CreateApiKeyPayload',
  types: () => [CreateApiKeySuccess, GqlNotFoundError] as const,
  resolveType(value: { result?: unknown; entity?: string }) {
    if ('result' in value) return CreateApiKeySuccess;
    return GqlNotFoundError;
  },
});

export const RevokeApiKeyPayload = createUnionType({
  name: 'RevokeApiKeyPayload',
  types: () => [RevokeApiKeySuccess, GqlNotFoundError, GqlSalesChannelError] as const,
  resolveType(value: { apiKey?: unknown; entity?: string; code?: string }) {
    if ('apiKey' in value) return RevokeApiKeySuccess;
    if ('entity' in value) return GqlNotFoundError;
    return GqlSalesChannelError;
  },
});
