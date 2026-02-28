import { ObjectType, Field, createUnionType } from '@nestjs/graphql';
import {
  GqlValidationError,
  GqlNotFoundError,
} from '../../../common/graphql/shared-payloads.model.js';
import { WebhookSubscriptionModel } from './webhook-subscription.model.js';

@ObjectType()
export class WebhookSubscriptionSuccess {
  @Field(() => WebhookSubscriptionModel)
  subscription!: WebhookSubscriptionModel;

  @Field(() => String, { nullable: true })
  secret?: string | null;
}

@ObjectType()
export class RotateSecretSuccess {
  @Field(() => WebhookSubscriptionModel)
  subscription!: WebhookSubscriptionModel;

  @Field(() => String)
  secret!: string;
}

@ObjectType()
export class DeleteWebhookSuccess {
  @Field(() => Boolean)
  deleted!: boolean;
}

export const CreateWebhookSubscriptionPayload = createUnionType({
  name: 'CreateWebhookSubscriptionPayload',
  types: () => [WebhookSubscriptionSuccess, GqlValidationError] as const,
  resolveType(value: { subscription?: unknown; fields?: unknown[] }) {
    if ('subscription' in value) return WebhookSubscriptionSuccess;
    return GqlValidationError;
  },
});

export const UpdateWebhookSubscriptionPayload = createUnionType({
  name: 'UpdateWebhookSubscriptionPayload',
  types: () => [WebhookSubscriptionSuccess, GqlNotFoundError, GqlValidationError] as const,
  resolveType(value: { subscription?: unknown; entity?: string; fields?: unknown[] }) {
    if ('subscription' in value) return WebhookSubscriptionSuccess;
    if ('fields' in value) return GqlValidationError;
    return GqlNotFoundError;
  },
});

export const DeleteWebhookSubscriptionPayload = createUnionType({
  name: 'DeleteWebhookSubscriptionPayload',
  types: () => [DeleteWebhookSuccess, GqlNotFoundError] as const,
  resolveType(value: { deleted?: boolean; entity?: string }) {
    if ('deleted' in value) return DeleteWebhookSuccess;
    return GqlNotFoundError;
  },
});

export const RotateWebhookSecretPayload = createUnionType({
  name: 'RotateWebhookSecretPayload',
  types: () => [RotateSecretSuccess, GqlNotFoundError] as const,
  resolveType(value: { secret?: string; entity?: string }) {
    if ('secret' in value) return RotateSecretSuccess;
    return GqlNotFoundError;
  },
});
