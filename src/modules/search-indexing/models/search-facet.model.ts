import { ObjectType, Field, Int } from '@nestjs/graphql';

@ObjectType()
export class SearchFacetValueModel {
  @Field(() => String)
  value!: string;

  @Field(() => Int)
  count!: number;
}

@ObjectType()
export class SearchFacetModel {
  @Field(() => String)
  name!: string;

  @Field(() => [SearchFacetValueModel])
  values!: SearchFacetValueModel[];
}
