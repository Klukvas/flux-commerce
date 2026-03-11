import { InputType, Field } from '@nestjs/graphql';
import { GraphQLJSON } from 'graphql-scalars';
import { z } from 'zod';

@InputType()
export class AttributeValueInput {
  @Field(() => String)
  definitionId!: string;

  @Field(() => GraphQLJSON)
  value!: unknown;

  @Field(() => Boolean, { nullable: true })
  isRequired?: boolean;
}

export const attributeValueSchema = z.object({
  definitionId: z.string().min(1, 'Definition ID is required'),
  value: z.unknown(),
  isRequired: z.boolean().optional(),
});
