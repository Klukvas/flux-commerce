import { ObjectType, Field, Int } from '@nestjs/graphql';
import { CursorPageInfo } from '../../../common/graphql/cursor-page-info.type.js';
import { OrderModel } from './order.model.js';

@ObjectType()
export class OrderEdge {
  @Field(() => OrderModel)
  node!: OrderModel;

  @Field(() => String)
  cursor!: string;
}

@ObjectType()
export class OrderConnection {
  @Field(() => [OrderEdge])
  edges!: OrderEdge[];

  @Field(() => CursorPageInfo)
  pageInfo!: CursorPageInfo;

  @Field(() => Int)
  totalCount!: number;
}
