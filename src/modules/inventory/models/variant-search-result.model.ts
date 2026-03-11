import { ObjectType, Field, ID } from '@nestjs/graphql';

@ObjectType()
export class VariantSearchResultModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  sku!: string;

  @Field(() => String)
  name!: string;

  @Field(() => String)
  productName!: string;

  @Field(() => String)
  productId!: string;
}
