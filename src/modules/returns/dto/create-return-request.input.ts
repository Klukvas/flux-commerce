import { InputType, Field, Int } from '@nestjs/graphql';
import { z } from 'zod';
import { ReturnItemReason } from '../models/return-enums.js';

@InputType()
export class ReturnItemInput {
  @Field(() => String)
  orderItemId!: string;

  @Field(() => Int)
  quantity!: number;

  @Field(() => ReturnItemReason)
  reason!: ReturnItemReason;

  @Field(() => String, { nullable: true })
  note?: string;
}

@InputType()
export class CreateReturnRequestInput {
  @Field(() => String)
  orderId!: string;

  @Field(() => String)
  reason!: string;

  @Field(() => [ReturnItemInput])
  items!: ReturnItemInput[];
}

export const createReturnRequestSchema = z.object({
  orderId: z.string().uuid(),
  reason: z.string().min(1).max(1000),
  items: z
    .array(
      z.object({
        orderItemId: z.string().uuid(),
        quantity: z.number().int().positive(),
        reason: z.enum([
          'DEFECTIVE',
          'WRONG_ITEM',
          'NOT_AS_DESCRIBED',
          'CHANGED_MIND',
          'SIZE_FIT',
          'DAMAGED_IN_TRANSIT',
          'OTHER',
        ]),
        note: z.string().max(500).optional(),
      }),
    )
    .min(1, 'At least one item is required'),
});
