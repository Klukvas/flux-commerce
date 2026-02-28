import { ObjectType, Field, createUnionType } from '@nestjs/graphql';
import { GqlValidationError } from '../../../common/graphql/shared-payloads.model.js';
import { SearchResultModel } from './search-result.model.js';

// -- Search Products Payload --------------------------------------------------

@ObjectType()
export class SearchProductsSuccess {
  @Field(() => SearchResultModel)
  result!: SearchResultModel;
}

export const SearchProductsPayload = createUnionType({
  name: 'SearchProductsPayload',
  types: () => [SearchProductsSuccess, GqlValidationError] as const,
  resolveType(value: { result?: unknown; fields?: unknown[] }) {
    if ('result' in value) return SearchProductsSuccess;
    return GqlValidationError;
  },
});

// -- Reindex Products Payload -------------------------------------------------

@ObjectType()
export class ReindexProductsSuccess {
  @Field(() => String)
  jobId!: string;

  @Field(() => String)
  message!: string;
}

export const ReindexProductsPayload = createUnionType({
  name: 'ReindexProductsPayload',
  types: () => [ReindexProductsSuccess, GqlValidationError] as const,
  resolveType(value: { jobId?: unknown; fields?: unknown[] }) {
    if ('jobId' in value) return ReindexProductsSuccess;
    return GqlValidationError;
  },
});
