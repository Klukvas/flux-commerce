import { InputType, Field } from '@nestjs/graphql';
import { z } from 'zod';
import { AttributeTypeGql } from '../models/attribute-type.enum.js';

@InputType()
export class CreateAttributeDefinitionInput {
  @Field(() => String)
  name!: string;

  @Field(() => String, { nullable: true })
  slug?: string;

  @Field(() => AttributeTypeGql)
  type!: AttributeTypeGql;

  @Field(() => Boolean, { nullable: true })
  isFilterable?: boolean;

  @Field(() => Boolean, { nullable: true })
  isVisible?: boolean;

  @Field(() => Number, { nullable: true })
  position?: number;
}

export const createAttributeDefinitionSchema = z.object({
  name: z
    .string()
    .min(1, 'Name is required')
    .max(100, 'Name must be 100 characters or less')
    .transform((v) => v.trim()),
  slug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase alphanumeric with hyphens')
    .optional(),
  type: z.enum(['TEXT', 'NUMBER', 'BOOLEAN', 'SELECT', 'MULTI_SELECT', 'DATE', 'COLOR']),
  isFilterable: z.boolean().optional(),
  isVisible: z.boolean().optional(),
  position: z.number().int().min(0).optional(),
});
