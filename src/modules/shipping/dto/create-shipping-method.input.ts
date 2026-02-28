import { InputType, Field, Int } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class CreateShippingMethodInput {
  @Field(() => String)
  name!: string;

  @Field(() => String, { nullable: true })
  description?: string;

  @Field(() => String, { nullable: true })
  carrier?: string;

  @Field(() => Int, { nullable: true })
  minDeliveryDays?: number;

  @Field(() => Int, { nullable: true })
  maxDeliveryDays?: number;
}

export const createShippingMethodSchema = z
  .object({
    name: z.string().min(1).max(100),
    description: z.string().optional(),
    carrier: z.string().optional(),
    minDeliveryDays: z.number().int().nonnegative().optional(),
    maxDeliveryDays: z.number().int().nonnegative().optional(),
  })
  .refine(
    (data) =>
      data.minDeliveryDays == null ||
      data.maxDeliveryDays == null ||
      data.minDeliveryDays <= data.maxDeliveryDays,
    {
      message: 'minDeliveryDays must be less than or equal to maxDeliveryDays',
      path: ['minDeliveryDays'],
    },
  );
