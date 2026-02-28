import { InputType, Field } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class CancelOrderInput {
  @Field(() => String)
  orderId!: string;

  @Field(() => String, { nullable: true })
  reason?: string;
}

export const cancelOrderSchema = z.object({
  orderId: z.string().uuid(),
  reason: z.string().max(500).optional(),
});
