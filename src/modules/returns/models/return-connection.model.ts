import { ObjectType, Field, Int } from '@nestjs/graphql';
import { CursorPageInfo } from '../../../common/graphql/cursor-page-info.type.js';
import { ReturnRequestModel } from './return-request.model.js';

@ObjectType()
export class ReturnRequestEdge {
  @Field(() => ReturnRequestModel)
  node!: ReturnRequestModel;

  @Field(() => String)
  cursor!: string;
}

@ObjectType()
export class ReturnRequestConnection {
  @Field(() => [ReturnRequestEdge])
  edges!: ReturnRequestEdge[];

  @Field(() => CursorPageInfo)
  pageInfo!: CursorPageInfo;

  @Field(() => Int)
  totalCount!: number;
}
