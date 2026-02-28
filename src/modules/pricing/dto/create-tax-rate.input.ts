import { InputType, Field, Float, Int } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class CreateTaxRateInput {
  @Field(() => String)
  taxCategoryId!: string;

  @Field(() => String)
  taxZoneId!: string;

  @Field(() => String)
  name!: string;

  @Field(() => Float)
  rate!: number;

  @Field(() => Boolean, { nullable: true })
  isCompound?: boolean;

  @Field(() => Int, { nullable: true })
  priority?: number;
}

export const createTaxRateSchema = z.object({
  taxCategoryId: z.string().min(1, 'Tax category ID is required'),
  taxZoneId: z.string().min(1, 'Tax zone ID is required'),
  name: z
    .string()
    .min(1, 'Name is required')
    .max(100)
    .transform((v) => v.trim()),
  rate: z
    .number()
    .min(0, 'Rate must be between 0 and 1')
    .max(1, 'Rate must be between 0 and 1'),
  isCompound: z.boolean().optional(),
  priority: z.number().int().min(0).optional(),
});
