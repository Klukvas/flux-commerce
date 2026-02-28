import { InputType, Field } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class UpdateCollectionInput {
  @Field(() => String, { nullable: true })
  name?: string;

  @Field(() => String, { nullable: true })
  description?: string;
}

export const updateCollectionSchema = z.object({
  name: z
    .string()
    .min(1)
    .max(255)
    .transform((v) => v.trim())
    .optional(),
  description: z.string().optional(),
});
