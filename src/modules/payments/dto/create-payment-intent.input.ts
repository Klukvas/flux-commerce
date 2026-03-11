import { InputType, Field, Int } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class CreatePaymentIntentInput {
  @Field(() => String)
  orderId!: string;

  @Field(() => Int)
  amount!: number;

  @Field(() => String)
  currencyCode!: string;

  @Field(() => String, { nullable: true })
  provider?: string;
}

export const createPaymentIntentSchema = z.object({
  orderId: z.string().uuid(),
  amount: z.number().int().positive(),
  currencyCode: z.string().length(3).toUpperCase(),
  provider: z.enum(['stripe', 'monobank']).default('stripe'),
});
