import { InputType, Field, Int } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class CreateShippingRateInput {
  @Field(() => String)
  shippingMethodId!: string;

  @Field(() => String)
  shippingZoneId!: string;

  @Field(() => Int, { nullable: true })
  minOrderAmount?: number;

  @Field(() => Int, { nullable: true })
  maxOrderAmount?: number;

  @Field(() => Int)
  price!: number;

  @Field(() => String)
  currencyCode!: string;
}

export const createShippingRateSchema = z
  .object({
    shippingMethodId: z.string().uuid(),
    shippingZoneId: z.string().uuid(),
    minOrderAmount: z.number().int().nonnegative().optional(),
    maxOrderAmount: z.number().int().nonnegative().optional(),
    price: z.number().int().nonnegative(),
    currencyCode: z.string().length(3).toUpperCase(),
  })
  .refine(
    (data) =>
      data.minOrderAmount == null ||
      data.maxOrderAmount == null ||
      data.minOrderAmount <= data.maxOrderAmount,
    {
      message: 'minOrderAmount must be less than or equal to maxOrderAmount',
      path: ['minOrderAmount'],
    },
  );
