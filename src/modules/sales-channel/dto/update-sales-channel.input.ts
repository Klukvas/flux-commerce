import { InputType, Field } from '@nestjs/graphql';
import { GraphQLJSON } from 'graphql-scalars';
import { z } from 'zod';

@InputType()
export class UpdateSalesChannelInput {
  @Field(() => String)
  id!: string;

  @Field(() => String, { nullable: true })
  name?: string;

  @Field(() => String, { nullable: true })
  slug?: string;

  @Field(() => String, { nullable: true })
  description?: string;

  @Field(() => String, { nullable: true })
  defaultCurrencyCode?: string;

  @Field(() => String, { nullable: true })
  defaultLocale?: string;

  @Field(() => Boolean, { nullable: true })
  isActive?: boolean;

  @Field(() => GraphQLJSON, { nullable: true })
  metadata?: unknown;
}

export const updateSalesChannelSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(100).optional(),
  slug: z
    .string()
    .min(1)
    .max(100)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase alphanumeric with hyphens')
    .optional(),
  description: z.string().max(500).nullable().optional(),
  defaultCurrencyCode: z
    .string()
    .length(3)
    .regex(/^[A-Z]{3}$/)
    .optional(),
  defaultLocale: z
    .string()
    .max(10)
    .regex(/^[a-z]{2}(-[A-Z]{2})?$/)
    .optional(),
  isActive: z.boolean().optional(),
  metadata: z.unknown().optional(),
});
