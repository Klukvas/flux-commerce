import { InputType, Field } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class CreateTaxCategoryInput {
  @Field(() => String)
  name!: string;

  @Field(() => String, { nullable: true })
  description?: string;

  @Field(() => Boolean, { nullable: true })
  isDefault?: boolean;
}

export const createTaxCategorySchema = z.object({
  name: z
    .string()
    .min(1, 'Name is required')
    .max(100)
    .transform((v) => v.trim()),
  description: z.string().optional(),
  isDefault: z.boolean().optional(),
});
