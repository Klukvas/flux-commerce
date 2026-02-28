import { InputType, Field } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class UpdateProfileInput {
  @Field(() => String, { nullable: true })
  firstName?: string;

  @Field(() => String, { nullable: true })
  lastName?: string;

  @Field(() => String, { nullable: true })
  phone?: string;
}

export const updateProfileSchema = z.object({
  firstName: z
    .string()
    .min(1)
    .max(100)
    .transform((v) => v.trim())
    .optional(),
  lastName: z
    .string()
    .min(1)
    .max(100)
    .transform((v) => v.trim())
    .optional(),
  phone: z
    .string()
    .regex(/^\+?[1-9]\d{6,14}$/, 'Invalid phone number format')
    .optional(),
});
