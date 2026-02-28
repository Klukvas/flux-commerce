import { InputType, Field, Int } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class FulfillmentItemInput {
  @Field(() => String)
  orderItemId!: string;

  @Field(() => Int)
  quantity!: number;
}

@InputType()
export class CreateFulfillmentInput {
  @Field(() => String)
  orderId!: string;

  @Field(() => [FulfillmentItemInput])
  items!: FulfillmentItemInput[];

  @Field(() => String, { nullable: true })
  trackingNumber?: string;

  @Field(() => String, { nullable: true })
  trackingUrl?: string;

  @Field(() => String, { nullable: true })
  carrier?: string;

  @Field(() => String, { nullable: true })
  warehouseId?: string;

  @Field(() => String, { nullable: true })
  shippingMethodId?: string;
}

export const createFulfillmentSchema = z.object({
  orderId: z.string().uuid(),
  items: z
    .array(
      z.object({
        orderItemId: z.string().uuid(),
        quantity: z.number().int().positive(),
      }),
    )
    .min(1),
  trackingNumber: z.string().optional(),
  trackingUrl: z.string().url().optional(),
  carrier: z.string().optional(),
  warehouseId: z.string().uuid().optional(),
  shippingMethodId: z.string().uuid().optional(),
});
