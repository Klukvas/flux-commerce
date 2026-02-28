import { InputType, Field, Int } from '@nestjs/graphql';
import { z } from 'zod';
import { SearchFilterInput, searchFilterSchema } from './search-filter.input.js';

@InputType()
export class SearchProductsInput {
  @Field(() => String)
  query!: string;

  @Field(() => [SearchFilterInput], { nullable: true })
  filters?: SearchFilterInput[];

  @Field(() => Int, { nullable: true, defaultValue: 1 })
  page?: number;

  @Field(() => Int, { nullable: true, defaultValue: 20 })
  limit?: number;

  @Field(() => String, { nullable: true, description: 'Sort expression, e.g. "price:asc"' })
  sort?: string;
}

export const searchProductsSchema = z.object({
  query: z
    .string()
    .min(1, 'Search query is required')
    .max(200, 'Search query must be at most 200 characters')
    .transform((v) => v.trim()),
  filters: z.array(searchFilterSchema).optional(),
  page: z.number().int().min(1, 'Page must be at least 1').default(1),
  limit: z
    .number()
    .int()
    .min(1, 'Limit must be at least 1')
    .max(100, 'Limit must be at most 100')
    .default(20),
  sort: z.string().optional(),
});
