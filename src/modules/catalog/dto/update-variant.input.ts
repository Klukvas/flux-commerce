import { InputType, Field, Float } from '@nestjs/graphql';
import { z } from 'zod';
import { DimensionsInput, dimensionsSchema } from './dimensions.input.js';
import { PriceInput, priceSchema } from './price.input.js';
import { AttributeValueInput, attributeValueSchema } from './attribute-value.input.js';

@InputType()
export class UpdateVariantInput {
  @Field(() => String, { nullable: true })
  name?: string;

  @Field(() => [String], { nullable: true })
  optionValueIds?: string[];

  @Field(() => Float, { nullable: true })
  weight?: number;

  @Field(() => DimensionsInput, { nullable: true })
  dimensions?: DimensionsInput;

  @Field(() => [PriceInput], { nullable: true })
  prices?: PriceInput[];

  @Field(() => [AttributeValueInput], { nullable: true })
  attributes?: AttributeValueInput[];
}

export const updateVariantSchema = z.object({
  name: z
    .string()
    .min(1)
    .max(255)
    .transform((v) => v.trim())
    .optional(),
  optionValueIds: z.array(z.string()).optional(),
  weight: z.number().positive().optional(),
  dimensions: dimensionsSchema.optional(),
  prices: z.array(priceSchema).optional(),
  attributes: z.array(attributeValueSchema).optional(),
});
