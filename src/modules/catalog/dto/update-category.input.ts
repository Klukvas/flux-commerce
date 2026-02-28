import { InputType, Field, Int } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class UpdateCategoryInput {
  @Field(() => String, { nullable: true })
  name?: string;

  @Field(() => String, { nullable: true })
  description?: string;

  @Field(() => String, { nullable: true })
  parentId?: string;

  @Field(() => Int, { nullable: true })
  position?: number;

  @Field(() => String, { nullable: true })
  metaTitle?: string;

  @Field(() => String, { nullable: true })
  metaDescription?: string;
}

export const updateCategorySchema = z.object({
  name: z
    .string()
    .min(1)
    .max(255)
    .transform((v) => v.trim())
    .optional(),
  description: z.string().optional(),
  parentId: z.string().nullable().optional(),
  position: z.number().int().min(0).optional(),
  metaTitle: z.string().max(255).optional(),
  metaDescription: z.string().max(500).optional(),
});
