import { InputType, Field } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class CreateAttributeOptionInput {
  @Field(() => String)
  label!: string;

  @Field(() => String)
  value!: string;

  @Field(() => Number, { nullable: true })
  position?: number;
}

export const createAttributeOptionSchema = z.object({
  label: z
    .string()
    .min(1, 'Label is required')
    .max(100, 'Label must be 100 characters or less')
    .transform((v) => v.trim()),
  value: z
    .string()
    .min(1, 'Value is required')
    .max(100, 'Value must be 100 characters or less')
    .transform((v) => v.trim()),
  position: z.number().int().min(0).optional(),
});
