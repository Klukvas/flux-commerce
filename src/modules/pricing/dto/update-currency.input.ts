import { InputType, Field, Int } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class UpdateCurrencyInput {
  @Field(() => String, { nullable: true })
  name?: string;

  @Field(() => String, { nullable: true })
  symbol?: string;

  @Field(() => Int, { nullable: true })
  decimalPlaces?: number;

  @Field(() => Boolean, { nullable: true })
  isActive?: boolean;
}

export const updateCurrencySchema = z.object({
  name: z
    .string()
    .min(1, 'Name is required')
    .max(50)
    .transform((v) => v.trim())
    .optional(),
  symbol: z.string().min(1, 'Symbol is required').max(5).optional(),
  decimalPlaces: z
    .number()
    .int()
    .min(0, 'Decimal places must be between 0 and 4')
    .max(4, 'Decimal places must be between 0 and 4')
    .optional(),
  isActive: z.boolean().optional(),
});
