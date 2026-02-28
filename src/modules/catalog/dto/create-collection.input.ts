import { InputType, Field } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class CreateCollectionInput {
  @Field(() => String)
  name!: string;

  @Field(() => String, { nullable: true })
  slug?: string;

  @Field(() => String, { nullable: true })
  description?: string;
}

export const createCollectionSchema = z.object({
  name: z
    .string()
    .min(1, 'Name is required')
    .max(255)
    .transform((v) => v.trim()),
  slug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase alphanumeric with hyphens')
    .optional(),
  description: z.string().optional(),
});
