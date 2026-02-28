import { InputType, Field } from '@nestjs/graphql';
import { GraphQLJSON } from 'graphql-scalars';
import { z } from 'zod';

@InputType()
export class UpdatePreferencesInput {
  @Field(() => String, { nullable: true })
  locale?: string;

  @Field(() => String, { nullable: true })
  currencyCode?: string;

  @Field(() => Boolean, { nullable: true })
  marketingOptIn?: boolean;

  @Field(() => GraphQLJSON, { nullable: true })
  preferencesJson?: unknown;
}

export const updatePreferencesSchema = z.object({
  locale: z.string().min(2).max(10).optional(),
  currencyCode: z
    .string()
    .length(3, 'Currency code must be exactly 3 characters')
    .transform((v) => v.toUpperCase())
    .optional(),
  marketingOptIn: z.boolean().optional(),
  preferencesJson: z
    .record(z.string(), z.unknown())
    .refine((v) => JSON.stringify(v).length <= 4096, 'Preferences JSON must not exceed 4 KB')
    .optional(),
});
