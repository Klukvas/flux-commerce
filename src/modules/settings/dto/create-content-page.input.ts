import { InputType, Field } from '@nestjs/graphql';
import { z } from 'zod';
import { ContentPageStatusGql } from '../models/content-page.model.js';

@InputType()
export class CreateContentPageInput {
  @Field(() => String)
  slug!: string;

  @Field(() => String)
  title!: string;

  @Field(() => String)
  body!: string;

  @Field(() => ContentPageStatusGql, { nullable: true })
  status?: ContentPageStatusGql;

  @Field(() => String, { nullable: true })
  seoTitle?: string;

  @Field(() => String, { nullable: true })
  seoDescription?: string;
}

export const createContentPageSchema = z.object({
  slug: z
    .string()
    .min(1, 'Slug is required')
    .max(255)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase alphanumeric with hyphens'),
  title: z.string().min(1, 'Title is required').max(500),
  body: z.string().min(1, 'Body is required'),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional(),
  seoTitle: z.string().max(200).optional(),
  seoDescription: z.string().max(500).optional(),
});
