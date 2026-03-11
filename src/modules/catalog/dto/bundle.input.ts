import { InputType, Field, Int } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class BundleItemInput {
  @Field(() => String)
  variantId!: string;

  @Field(() => Int, { defaultValue: 1 })
  quantity!: number;
}

@InputType()
export class BundlePriceInput {
  @Field(() => String)
  currencyCode!: string;

  @Field(() => Int)
  amount!: number;
}

@InputType()
export class CreateBundleInput {
  @Field(() => String)
  name!: string;

  @Field(() => String, { nullable: true })
  slug?: string;

  @Field(() => String, { nullable: true })
  description?: string;

  @Field(() => [BundleItemInput])
  items!: BundleItemInput[];

  @Field(() => [BundlePriceInput])
  prices!: BundlePriceInput[];
}

@InputType()
export class UpdateBundleInput {
  @Field(() => String, { nullable: true })
  name?: string;

  @Field(() => String, { nullable: true })
  description?: string;

  @Field(() => [BundleItemInput], { nullable: true })
  items?: BundleItemInput[];

  @Field(() => [BundlePriceInput], { nullable: true })
  prices?: BundlePriceInput[];
}

export const bundleItemSchema = z.object({
  variantId: z.string().uuid('Invalid variant ID'),
  quantity: z.number().int().min(1, 'Quantity must be at least 1'),
});

export const bundlePriceSchema = z.object({
  currencyCode: z.string().min(3).max(3),
  amount: z.number().int().min(0, 'Amount must be non-negative'),
});

const uniqueVariantIds = (items: readonly { variantId: string }[]) => {
  const ids = items.map((i) => i.variantId);
  return new Set(ids).size === ids.length;
};

const uniqueCurrencyCodes = (prices: readonly { currencyCode: string }[]) => {
  const codes = prices.map((p) => p.currencyCode);
  return new Set(codes).size === codes.length;
};

export const createBundleSchema = z.object({
  name: z
    .string()
    .min(1, 'Name is required')
    .max(255)
    .transform((v) => v.trim()),
  slug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase alphanumeric with hyphens')
    .optional(),
  description: z.string().optional(),
  items: z
    .array(bundleItemSchema)
    .min(1, 'At least one item is required')
    .refine(uniqueVariantIds, 'Duplicate variant IDs are not allowed'),
  prices: z
    .array(bundlePriceSchema)
    .min(1, 'At least one price is required')
    .refine(uniqueCurrencyCodes, 'Duplicate currency codes are not allowed'),
});

export const updateBundleSchema = z.object({
  name: z
    .string()
    .min(1, 'Name is required')
    .max(255)
    .transform((v) => v.trim())
    .optional(),
  description: z.string().optional(),
  items: z
    .array(bundleItemSchema)
    .min(1, 'At least one item is required')
    .refine(uniqueVariantIds, 'Duplicate variant IDs are not allowed')
    .optional(),
  prices: z
    .array(bundlePriceSchema)
    .min(1, 'At least one price is required')
    .refine(uniqueCurrencyCodes, 'Duplicate currency codes are not allowed')
    .optional(),
});
