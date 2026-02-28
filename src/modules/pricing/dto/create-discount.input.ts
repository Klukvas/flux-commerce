import { InputType, Field, Int } from '@nestjs/graphql';
import { GraphQLJSON } from 'graphql-scalars';
import { z } from 'zod';
import { DiscountTypeGql, DiscountScopeGql } from '../models/pricing-enums.js';

@InputType()
export class CreateDiscountInput {
  @Field(() => String)
  name!: string;

  @Field(() => DiscountTypeGql)
  type!: DiscountTypeGql;

  @Field(() => Int)
  value!: number;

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

export const createDiscountSchema = z.object({
  name: z
    .string()
    .min(1, 'Name is required')
    .max(100)
    .transform((v) => v.trim()),
  type: z.enum(['PERCENTAGE', 'FIXED_AMOUNT', 'FREE_SHIPPING']),
  value: z.number().int().min(0, 'Value must be non-negative'),
  scope: z.enum(['ORDER', 'PRODUCT', 'SHIPPING']).optional(),
  minimumOrderAmount: z.number().int().min(0).optional(),
  maximumDiscountAmount: z.number().int().min(0).optional(),
  startsAt: z.coerce.date().optional(),
  endsAt: z.coerce.date().optional(),
  isActive: z.boolean().optional(),
  metadata: z.unknown().optional(),
});
