import { InputType, Field, Int } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class CreateCurrencyInput {
  @Field(() => String)
  code!: string;

  @Field(() => String)
  name!: string;

  @Field(() => String)
  symbol!: string;

  @Field(() => Int)
  decimalPlaces!: number;
}

export const createCurrencySchema = z.object({
  code: z
    .string()
    .length(3, 'Currency code must be exactly 3 characters')
    .regex(/^[A-Z]{3}$/, 'Currency code must be 3 uppercase letters'),
  name: z
    .string()
    .min(1, 'Name is required')
    .max(50)
    .transform((v) => v.trim()),
  symbol: z
    .string()
    .min(1, 'Symbol is required')
    .max(5),
  decimalPlaces: z
    .number()
    .int()
    .min(0, 'Decimal places must be between 0 and 4')
    .max(4, 'Decimal places must be between 0 and 4'),
});
