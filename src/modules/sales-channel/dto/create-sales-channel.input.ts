import { InputType, Field } from '@nestjs/graphql';
import { GraphQLJSON } from 'graphql-scalars';
import { z } from 'zod';

@InputType()
export class CreateSalesChannelInput {
  @Field(() => String)
  name!: string;

  @Field(() => String)
  slug!: string;

  @Field(() => String, { nullable: true })
  description?: string;

  @Field(() => String, { nullable: true })
  defaultCurrencyCode?: string;

  @Field(() => String, { nullable: true })
  defaultLocale?: string;

  @Field(() => GraphQLJSON, { nullable: true })
  metadata?: unknown;
}

export const createSalesChannelSchema = z.object({
  name: z.string().min(1).max(100),
  slug: z
    .string()
    .min(1)
    .max(100)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase alphanumeric with hyphens'),
  description: z.string().max(500).optional(),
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
  metadata: z.unknown().optional(),
});
