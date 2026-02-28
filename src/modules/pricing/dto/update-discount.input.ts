import { InputType, Field, Int } from '@nestjs/graphql';
import { GraphQLJSON } from 'graphql-scalars';
import { z } from 'zod';
import { DiscountTypeGql, DiscountScopeGql } from '../models/pricing-enums.js';

@InputType()
export class UpdateDiscountInput {
  @Field(() => String, { nullable: true })
  name?: string;

  @Field(() => DiscountTypeGql, { nullable: true })
  type?: DiscountTypeGql;

  @Field(() => Int, { nullable: true })
  value?: number;

  @Field(() => DiscountScopeGql, { nullable: true })
  scope?: DiscountScopeGql;

  @Field(() => Int, { nullable: true })
  minimumOrderAmount?: number;

  @Field(() => Int, { nullable: true })
  maximumDiscountAmount?: number;

  @Field(() => Date, { nullable: true })
  startsAt?: Date;

  @Field(() => Date, { nullable: true })
  endsAt?: Date;

  @Field(() => Boolean, { nullable: true })
  isActive?: boolean;

  @Field(() => GraphQLJSON, { nullable: true })
  metadata?: unknown;
}

export const updateDiscountSchema = z.object({
  name: z
    .string()
    .min(1)
    .max(100)
    .transform((v) => v.trim())
    .optional(),
  type: z.enum(['PERCENTAGE', 'FIXED_AMOUNT', 'FREE_SHIPPING']).optional(),
  value: z.number().int().min(0).optional(),
  scope: z.enum(['ORDER', 'PRODUCT', 'SHIPPING']).optional(),
  minimumOrderAmount: z.number().int().min(0).nullable().optional(),
  maximumDiscountAmount: z.number().int().min(0).nullable().optional(),
  startsAt: z.coerce.date().nullable().optional(),
  endsAt: z.coerce.date().nullable().optional(),
  isActive: z.boolean().optional(),
  metadata: z.unknown().optional(),
});
