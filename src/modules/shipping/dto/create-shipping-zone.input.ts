import { InputType, Field } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class CreateShippingZoneInput {
  @Field(() => String)
  name!: string;

  @Field(() => [String])
  countryCodes!: string[];

  @Field(() => [String], { nullable: true })
  stateCodes?: string[];

  @Field(() => [String], { nullable: true })
  postalCodePatterns?: string[];
}

export const createShippingZoneSchema = z.object({
  name: z.string().min(1).max(100),
  countryCodes: z.array(z.string().length(2).toUpperCase()).min(1),
  stateCodes: z.array(z.string()).default([]),
  postalCodePatterns: z.array(z.string()).default([]),
});
