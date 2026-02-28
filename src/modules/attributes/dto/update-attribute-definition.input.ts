import { InputType, Field } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class UpdateAttributeDefinitionInput {
  @Field(() => String, { nullable: true })
  name?: string;

  @Field(() => Boolean, { nullable: true })
  isFilterable?: boolean;

  @Field(() => Boolean, { nullable: true })
  isVisible?: boolean;

  @Field(() => Number, { nullable: true })
  position?: number;
}

export const updateAttributeDefinitionSchema = z.object({
  name: z
    .string()
    .min(1, 'Name is required')
    .max(100, 'Name must be 100 characters or less')
    .transform((v) => v.trim())
    .optional(),
  isFilterable: z.boolean().optional(),
  isVisible: z.boolean().optional(),
  position: z.number().int().min(0).optional(),
});
