import { InputType, Field } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class CreateTaxZoneInput {
  @Field(() => String)
  name!: string;

  @Field(() => [String])
  countryCodes!: string[];

  @Field(() => [String], { nullable: true })
  stateCodes?: string[];

  @Field(() => String, { nullable: true })
  postalCodePattern?: string;
}

export const createTaxZoneSchema = z.object({
  name: z
    .string()
    .min(1, 'Name is required')
    .max(100)
    .transform((v) => v.trim()),
  countryCodes: z
    .array(z.string().min(1))
    .min(1, 'At least one country code is required'),
  stateCodes: z.array(z.string()).optional(),
  postalCodePattern: z.string().optional(),
});
