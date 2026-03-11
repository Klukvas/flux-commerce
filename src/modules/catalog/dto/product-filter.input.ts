import { InputType, Field, ID, Int } from '@nestjs/graphql';
import { ProductStatusGql } from '../models/product-status.enum.js';
import { AttributeFilterInput } from './attribute-filter.input.js';

@InputType()
export class ProductFilterInput {
  @Field(() => [ID], { nullable: true, description: 'Filter by specific product IDs' })
  ids?: string[];

  @Field(() => String, { nullable: true })
  categorySlug?: string;

  @Field(() => String, { nullable: true })
  collectionSlug?: string;

  @Field(() => ProductStatusGql, { nullable: true })
  status?: ProductStatusGql;

  @Field(() => Int, { nullable: true })
  minPrice?: number;

  @Field(() => Int, { nullable: true })
  maxPrice?: number;

  @Field(() => String, { nullable: true })
  currency?: string;

  @Field(() => [AttributeFilterInput], { nullable: true })
  attributes?: AttributeFilterInput[];

  @Field(() => String, { nullable: true })
  search?: string;
}
