import { ObjectType, Field, Int } from '@nestjs/graphql';
import { CursorPageInfo } from '../../../common/graphql/cursor-page-info.type.js';
import { ProductEdge } from './product-edge.model.js';

@ObjectType()
export class ProductConnection {
  @Field(() => [ProductEdge])
  edges!: ProductEdge[];

  @Field(() => CursorPageInfo)
  pageInfo!: CursorPageInfo;

  @Field(() => Int)
  totalCount!: number;
}
