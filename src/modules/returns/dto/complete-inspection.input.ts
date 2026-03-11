import { InputType, Field, Int } from '@nestjs/graphql';
import { z } from 'zod';
import { ReturnItemCondition } from '../models/return-enums.js';

@InputType()
export class ItemConditionInput {
  @Field(() => String)
  returnItemId!: string;

  @Field(() => ReturnItemCondition)
  condition!: ReturnItemCondition;
}

@InputType()
export class RestockItemInput {
  @Field(() => String)
  returnItemId!: string;

  @Field(() => String)
  warehouseId!: string;
}

@InputType()
export class CompleteInspectionInput {
  @Field(() => String)
  returnRequestId!: string;

  @Field(() => [ItemConditionInput])
  itemConditions!: ItemConditionInput[];

  @Field(() => Int)
  refundAmount!: number;

  @Field(() => String, { nullable: true })
  adminNotes?: string;

  @Field(() => [RestockItemInput], { nullable: true })
  restockItems?: RestockItemInput[];
}

export const completeInspectionSchema = z.object({
  returnRequestId: z.string().uuid(),
  itemConditions: z
    .array(
      z.object({
        returnItemId: z.string().uuid(),
        condition: z.enum(['UNOPENED', 'LIKE_NEW', 'USED', 'DAMAGED', 'MISSING_PARTS']),
      }),
    )
    .min(1, 'At least one item condition is required'),
  refundAmount: z.number().int().positive('Refund amount must be positive'),
  adminNotes: z.string().max(1000).optional(),
  restockItems: z
    .array(
      z.object({
        returnItemId: z.string().uuid(),
        warehouseId: z.string().uuid(),
      }),
    )
    .optional(),
});
