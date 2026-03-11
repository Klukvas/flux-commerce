import { InputType, Field, ID } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class AssignProductsToChannelInput {
  @Field(() => ID)
  channelId!: string;

  @Field(() => [ID])
  productIds!: string[];
}

@InputType()
export class AssignCategoriesToChannelInput {
  @Field(() => ID)
  channelId!: string;

  @Field(() => [ID])
  categoryIds!: string[];
}

@InputType()
export class AssignCollectionsToChannelInput {
  @Field(() => ID)
  channelId!: string;

  @Field(() => [ID])
  collectionIds!: string[];
}

@InputType()
export class AssignShippingMethodsToChannelInput {
  @Field(() => ID)
  channelId!: string;

  @Field(() => [ID])
  methodIds!: string[];
}

export const assignIdsSchema = z.object({
  channelId: z.string().uuid(),
  ids: z.array(z.string().uuid()).min(1).max(100),
});
