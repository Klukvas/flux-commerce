import { InputType, Field } from '@nestjs/graphql';
import { GraphQLJSON } from 'graphql-scalars';
import { z } from 'zod';

@InputType()
export class CreateCartInput {
  @Field(() => String, { nullable: true })
  currencyCode?: string;

  @Field(() => GraphQLJSON, { nullable: true })
  metadata?: unknown;
}

export const createCartSchema = z.object({
  currencyCode: z
    .string()
    .length(3, 'Currency code must be exactly 3 characters')
    .toUpperCase()
    .default('USD'),
  metadata: z.unknown().optional(),
});
