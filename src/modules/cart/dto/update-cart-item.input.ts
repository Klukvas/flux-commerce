import { InputType, Field, Int } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class UpdateCartItemInput {
  @Field(() => String)
  cartId!: string;

  @Field(() => String)
  variantId!: string;

  @Field(() => Int)
  quantity!: number;
}

export const updateCartItemSchema = z.object({
  cartId: z.string().min(1, 'Cart ID is required'),
  variantId: z.string().min(1, 'Variant ID is required'),
  quantity: z
    .number()
    .int('Quantity must be a whole number')
    .min(1, 'Quantity must be at least 1')
    .max(99, 'Quantity must be at most 99'),
});
