import { InputType, Field, Int } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class ProcessRefundInput {
  @Field(() => String)
  orderId!: string;

  @Field(() => Int)
  amount!: number;

  @Field(() => String, { nullable: true })
  reason?: string;
}

export const processRefundSchema = z.object({
  orderId: z.string().uuid(),
  amount: z.number().int().positive(),
  reason: z.string().max(500).optional(),
});
