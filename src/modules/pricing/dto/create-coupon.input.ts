import { InputType, Field, Int } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class CreateCouponInput {
  @Field(() => String)
  discountId!: string;

  @Field(() => String)
  code!: string;

  @Field(() => Int, { nullable: true })
  usageLimit?: number;

  @Field(() => Int, { nullable: true })
  usageLimitPerCustomer?: number;

  @Field(() => Boolean, { nullable: true })
  isActive?: boolean;
}

export const createCouponSchema = z.object({
  discountId: z.string().min(1, 'Discount ID is required'),
  code: z
    .string()
    .min(1, 'Code is required')
    .max(50)
    .transform((v) => v.toUpperCase().trim()),
  usageLimit: z.number().int().min(1).optional(),
  usageLimitPerCustomer: z.number().int().min(1).optional(),
  isActive: z.boolean().optional(),
});
