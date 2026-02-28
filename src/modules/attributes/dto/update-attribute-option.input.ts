import { InputType, Field } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class UpdateAttributeOptionInput {
  @Field(() => String, { nullable: true })
  label?: string;

  @Field(() => Number, { nullable: true })
  position?: number;
}

export const updateAttributeOptionSchema = z.object({
  label: z
    .string()
    .min(1, 'Label is required')
    .max(100, 'Label must be 100 characters or less')
    .transform((v) => v.trim())
    .optional(),
  position: z.number().int().min(0).optional(),
});
