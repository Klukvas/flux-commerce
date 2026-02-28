import { InputType, Field } from '@nestjs/graphql';
import { GraphQLJSON } from 'graphql-scalars';
import { z } from 'zod';
import { ProductStatusGql } from '../models/product-status.enum.js';
import { AttributeValueInput, attributeValueSchema } from './attribute-value.input.js';

@InputType()
export class CreateProductInput {
  @Field(() => String)
  name!: string;

  @Field(() => String, { nullable: true })
  slug?: string;

  @Field(() => String, { nullable: true })
  description?: string;

  @Field(() => String, { nullable: true })
  shortDescription?: string;

  @Field(() => ProductStatusGql, { nullable: true })
  status?: ProductStatusGql;

  @Field(() => [String], { nullable: true })
  categoryIds?: string[];

  @Field(() => [String], { nullable: true })
  collectionIds?: string[];

  @Field(() => GraphQLJSON, { nullable: true })
  metadata?: unknown;

  @Field(() => String, { nullable: true })
  metaTitle?: string;

  @Field(() => String, { nullable: true })
  metaDescription?: string;

  @Field(() => String, { nullable: true })
  ogImageUrl?: string;

  @Field(() => [AttributeValueInput], { nullable: true })
  attributes?: AttributeValueInput[];
}

export const createProductSchema = z.object({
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
  shortDescription: z.string().max(500).optional(),
  status: z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']).optional(),
  categoryIds: z.array(z.string()).optional(),
  collectionIds: z.array(z.string()).optional(),
  metadata: z.unknown().optional(),
  metaTitle: z.string().max(255).optional(),
  metaDescription: z.string().max(500).optional(),
  ogImageUrl: z.string().url().optional(),
  attributes: z.array(attributeValueSchema).optional(),
});
