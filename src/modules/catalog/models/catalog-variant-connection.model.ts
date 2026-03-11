import { ObjectType, Field, Int } from '@nestjs/graphql';
import { CursorPageInfo } from '../../../common/graphql/cursor-page-info.type.js';
import { ProductVariantModel } from './product-variant.model.js';

@ObjectType()
export class CatalogVariantEdge {
  @Field(() => ProductVariantModel)
  node!: ProductVariantModel;

  @Field(() => String)
  cursor!: string;
}

@ObjectType()
export class CatalogVariantConnection {
  @Field(() => [CatalogVariantEdge])
  edges!: CatalogVariantEdge[];

  @Field(() => CursorPageInfo)
  pageInfo!: CursorPageInfo;

  @Field(() => Int)
  totalCount!: number;
}
