import { ObjectType, Field, ID } from '@nestjs/graphql';
import { GraphQLJSON } from 'graphql-scalars';

@ObjectType()
export class SalesChannelModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  name!: string;

  @Field(() => String)
  slug!: string;

  @Field(() => String, { nullable: true })
  description?: string | null;

  @Field(() => String)
  defaultCurrencyCode!: string;

  @Field(() => String)
  defaultLocale!: string;

  @Field(() => Boolean)
  isActive!: boolean;

  @Field(() => GraphQLJSON, { nullable: true })
  metadata?: unknown;

  @Field(() => [SalesChannelApiKeyModel])
  apiKeys!: SalesChannelApiKeyModel[];

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Date)
  updatedAt!: Date;
}

@ObjectType()
export class SalesChannelApiKeyModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  salesChannelId!: string;

  @Field(() => String)
  keyPrefix!: string;

  @Field(() => String, { nullable: true })
  label?: string | null;

  @Field(() => Boolean)
  isActive!: boolean;

  @Field(() => Date, { nullable: true })
  lastUsedAt?: Date | null;

  @Field(() => Date, { nullable: true })
  expiresAt?: Date | null;

  @Field(() => Date)
  createdAt!: Date;
}

@ObjectType()
export class CreatedApiKeyModel {
  @Field(() => SalesChannelApiKeyModel)
  apiKey!: SalesChannelApiKeyModel;

  @Field(() => String, { description: 'Raw key — shown only once, not stored' })
  rawKey!: string;
}
