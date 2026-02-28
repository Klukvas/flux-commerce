import { InputType, Field, Float } from '@nestjs/graphql';
import { z } from 'zod';
import { DimensionsInput, dimensionsSchema } from './dimensions.input.js';
import { PriceInput, priceSchema } from './price.input.js';
import { AttributeValueInput, attributeValueSchema } from './attribute-value.input.js';

@InputType()
export class CreateVariantInput {
  @Field(() => String)
  sku!: string;

  @Field(() => String)
  name!: string;

  @Field(() => [String], { nullable: true })
  optionValueIds?: string[];

  @Field(() => Float, { nullable: true })
  weight?: number;

  @Field(() => DimensionsInput, { nullable: true })
  dimensions?: DimensionsInput;

  @Field(() => [PriceInput])
  prices!: PriceInput[];

  @Field(() => [AttributeValueInput], { nullable: true })
  attributes?: AttributeValueInput[];
}

export const createVariantSchema = z.object({
  sku: z
    .string()
    .min(1, 'SKU is required')
    .max(100)
    .transform((v) => v.trim()),
  name: z
    .string()
    .min(1, 'Name is required')
    .max(255)
    .transform((v) => v.trim()),
  optionValueIds: z.array(z.string()).optional(),
  weight: z.number().positive().optional(),
  dimensions: dimensionsSchema.optional(),
  prices: z.array(priceSchema).min(1, 'At least one price is required'),
  attributes: z.array(attributeValueSchema).optional(),
});
