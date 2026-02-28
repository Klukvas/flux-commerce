import { InputType, Field } from '@nestjs/graphql';
import { z } from 'zod';
import { ContentPageStatusGql } from '../models/content-page.model.js';

@InputType()
export class UpdateContentPageInput {
  @Field(() => String, { nullable: true })
  title?: string;

  @Field(() => String, { nullable: true })
  body?: string;

  @Field(() => ContentPageStatusGql, { nullable: true })
  status?: ContentPageStatusGql;

  @Field(() => String, { nullable: true })
  seoTitle?: string;

  @Field(() => String, { nullable: true })
  seoDescription?: string;
}

export const updateContentPageSchema = z.object({
  title: z.string().min(1).max(500).optional(),
  body: z.string().min(1).optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional(),
  seoTitle: z.string().max(200).optional(),
  seoDescription: z.string().max(500).optional(),
});
