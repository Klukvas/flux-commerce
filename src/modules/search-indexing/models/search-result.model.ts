import { ObjectType, Field, Int, Float } from '@nestjs/graphql';
import { GraphQLJSON } from 'graphql-scalars';

@ObjectType()
export class SearchHitModel {
  @Field(() => String)
  id!: string;

  @Field(() => String)
  title!: string;

  @Field(() => String)
  slug!: string;

  @Field(() => String, { nullable: true })
  description?: string | null;

  @Field(() => Int, { nullable: true, description: 'Lowest variant price in cents' })
  price?: number | null;

  @Field(() => String, { nullable: true })
  imageUrl?: string | null;

  @Field(() => Float, { nullable: true, description: 'Relevance score from Meilisearch' })
  score?: number | null;
}

@ObjectType()
export class SearchResultModel {
  @Field(() => [SearchHitModel])
  hits!: SearchHitModel[];

  @Field(() => String)
  query!: string;

  @Field(() => Int)
  totalHits!: number;

  @Field(() => Int)
  processingTimeMs!: number;

  @Field(() => GraphQLJSON, { nullable: true })
  facetDistribution?: Record<string, Record<string, number>> | null;
}
