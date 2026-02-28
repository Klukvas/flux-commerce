import { InputType, Field, Int } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class PriceInput {
  @Field(() => String)
  currencyCode!: string;

  @Field(() => Int)
  amount!: number;

  @Field(() => String, { nullable: true })
  priceListId?: string;
}

export const priceSchema = z.object({
  currencyCode: z
    .string()
    .length(3, 'Currency code must be exactly 3 characters')
    .transform((v) => v.toUpperCase()),
  amount: z.number().int('Amount must be an integer (cents)').min(0, 'Amount cannot be negative'),
  priceListId: z.string().optional(),
});
