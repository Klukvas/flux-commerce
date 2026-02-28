import { InputType, Field, Int } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class SetVariantPriceInput {
  @Field(() => String)
  variantId!: string;

  @Field(() => String)
  currencyCode!: string;

  @Field(() => Int)
  amount!: number;

  @Field(() => Int, { nullable: true })
  compareAtAmount?: number;

  @Field(() => String, { nullable: true })
  priceListId?: string;
}

export const setVariantPriceSchema = z.object({
  variantId: z.string().min(1, 'Variant ID is required'),
  currencyCode: z
    .string()
    .length(3, 'Currency code must be exactly 3 characters')
    .regex(/^[A-Z]{3}$/, 'Currency code must be 3 uppercase letters'),
  amount: z.number().int().min(0, 'Amount must be non-negative'),
  compareAtAmount: z.number().int().min(0).optional(),
  priceListId: z.string().optional(),
});
