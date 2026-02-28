import { InputType, Field } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class UpdateAddressInput {
  @Field(() => String, { nullable: true })
  label?: string;

  @Field(() => String, { nullable: true })
  firstName?: string;

  @Field(() => String, { nullable: true })
  lastName?: string;

  @Field(() => String, { nullable: true })
  company?: string;

  @Field(() => String, { nullable: true })
  line1?: string;

  @Field(() => String, { nullable: true })
  line2?: string;

  @Field(() => String, { nullable: true })
  city?: string;

  @Field(() => String, { nullable: true })
  state?: string;

  @Field(() => String, { nullable: true })
  postalCode?: string;

  @Field(() => String, { nullable: true })
  countryCode?: string;

  @Field(() => String, { nullable: true })
  phone?: string;

  @Field(() => Boolean, { nullable: true })
  isDefaultShipping?: boolean;

  @Field(() => Boolean, { nullable: true })
  isDefaultBilling?: boolean;
}

export const updateAddressSchema = z.object({
  label: z.string().max(100).optional(),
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
  company: z.string().max(255).optional(),
  line1: z
    .string()
    .min(1)
    .max(255)
    .transform((v) => v.trim())
    .optional(),
  line2: z.string().max(255).optional(),
  city: z
    .string()
    .min(1)
    .max(100)
    .transform((v) => v.trim())
    .optional(),
  state: z.string().max(100).optional(),
  postalCode: z
    .string()
    .min(1)
    .max(20)
    .transform((v) => v.trim())
    .optional(),
  countryCode: z
    .string()
    .length(2, 'Country code must be exactly 2 characters')
    .transform((v) => v.toUpperCase())
    .optional(),
  phone: z
    .string()
    .regex(/^\+?[1-9]\d{6,14}$/, 'Invalid phone number format')
    .optional(),
  isDefaultShipping: z.boolean().optional(),
  isDefaultBilling: z.boolean().optional(),
});
