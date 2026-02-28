import { InputType, Field } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class CreateAddressInput {
  @Field(() => String, { nullable: true })
  label?: string;

  @Field(() => String)
  firstName!: string;

  @Field(() => String)
  lastName!: string;

  @Field(() => String, { nullable: true })
  company?: string;

  @Field(() => String)
  line1!: string;

  @Field(() => String, { nullable: true })
  line2?: string;

  @Field(() => String)
  city!: string;

  @Field(() => String, { nullable: true })
  state?: string;

  @Field(() => String)
  postalCode!: string;

  @Field(() => String)
  countryCode!: string;

  @Field(() => String, { nullable: true })
  phone?: string;

  @Field(() => Boolean, { nullable: true })
  isDefaultShipping?: boolean;

  @Field(() => Boolean, { nullable: true })
  isDefaultBilling?: boolean;
}

export const createAddressSchema = z.object({
  label: z.string().max(100).optional(),
  firstName: z
    .string()
    .min(1, 'First name is required')
    .max(100)
    .transform((v) => v.trim()),
  lastName: z
    .string()
    .min(1, 'Last name is required')
    .max(100)
    .transform((v) => v.trim()),
  company: z.string().max(255).optional(),
  line1: z
    .string()
    .min(1, 'Address line 1 is required')
    .max(255)
    .transform((v) => v.trim()),
  line2: z.string().max(255).optional(),
  city: z
    .string()
    .min(1, 'City is required')
    .max(100)
    .transform((v) => v.trim()),
  state: z.string().max(100).optional(),
  postalCode: z
    .string()
    .min(1, 'Postal code is required')
    .max(20)
    .transform((v) => v.trim()),
  countryCode: z
    .string()
    .length(2, 'Country code must be exactly 2 characters')
    .transform((v) => v.toUpperCase()),
  phone: z
    .string()
    .regex(/^\+?[1-9]\d{6,14}$/, 'Invalid phone number format')
    .optional(),
  isDefaultShipping: z.boolean().optional(),
  isDefaultBilling: z.boolean().optional(),
});
