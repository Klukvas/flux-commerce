import { InputType, Field } from '@nestjs/graphql';
import { GraphQLJSON } from 'graphql-scalars';
import { z } from 'zod';

@InputType()
export class AttributeValueInput {
  @Field(() => String)
  definitionId!: string;

  @Field(() => GraphQLJSON)
  value!: unknown;
}

export const attributeValueSchema = z.object({
  definitionId: z.string().min(1, 'Definition ID is required'),
  value: z.unknown(),
});
