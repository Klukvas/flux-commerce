import { InputType, Field, Int } from '@nestjs/graphql';
import { z } from 'zod';
import { InventoryMovementTypeGql } from '../models/inventory-enums.js';

@InputType()
export class AdjustStockInput {
  @Field(() => String)
  variantId!: string;

  @Field(() => String)
  warehouseId!: string;

  @Field(() => Int)
  quantity!: number;

  @Field(() => InventoryMovementTypeGql)
  type!: InventoryMovementTypeGql;

  @Field(() => String, { nullable: true })
  referenceType?: string;

  @Field(() => String, { nullable: true })
  referenceId?: string;

  @Field(() => String, { nullable: true })
  note?: string;
}

export const adjustStockSchema = z.object({
  variantId: z.string().min(1, 'Variant ID is required'),
  warehouseId: z.string().min(1, 'Warehouse ID is required'),
  quantity: z.number().int('Quantity must be an integer'),
  type: z.enum(['RECEIPT', 'SALE', 'RETURN', 'ADJUSTMENT', 'TRANSFER']),
  referenceType: z.string().optional(),
  referenceId: z.string().optional(),
  note: z.string().optional(),
});
