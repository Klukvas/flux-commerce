import { InputType, Field } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class SetAddressInput {
  @Field(() => String)
  checkoutId!: string;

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

  @Field(() => Boolean, { nullable: true, defaultValue: false })
  sameAsShipping?: boolean;
}

export const setAddressSchema = z.object({
  checkoutId: z.string().uuid(),
  firstName: z.string().min(1).max(50),
  lastName: z.string().min(1).max(50),
  company: z.string().max(100).optional(),
  line1: z.string().min(1).max(200),
  line2: z.string().max(200).optional(),
  city: z.string().min(1).max(100),
  state: z.string().max(100).optional(),
  postalCode: z.string().min(1).max(20),
  countryCode: z.string().length(2).toUpperCase(),
  phone: z.string().max(20).optional(),
  sameAsShipping: z.boolean().default(false),
});
