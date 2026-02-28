import { InputType, Field, Int } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class ReserveStockInput {
  @Field(() => String)
  variantId!: string;

  @Field(() => String)
  warehouseId!: string;

  @Field(() => Int)
  quantity!: number;

  @Field(() => Date)
  expiresAt!: Date;
}

export const reserveStockSchema = z.object({
  variantId: z.string().min(1, 'Variant ID is required'),
  warehouseId: z.string().min(1, 'Warehouse ID is required'),
  quantity: z.number().int('Quantity must be an integer').min(1, 'Quantity must be at least 1'),
  expiresAt: z.coerce.date(),
});
