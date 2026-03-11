import { ObjectType, Field, Int } from '@nestjs/graphql';
import { CursorPageInfo } from '../../../common/graphql/cursor-page-info.type.js';
import { BundleModel } from './bundle.model.js';

@ObjectType()
export class BundleEdge {
  @Field(() => BundleModel)
  node!: BundleModel;

  @Field(() => String)
  cursor!: string;
}

@ObjectType()
export class BundleConnection {
  @Field(() => [BundleEdge])
  edges!: BundleEdge[];

  @Field(() => CursorPageInfo)
  pageInfo!: CursorPageInfo;

  @Field(() => Int)
  totalCount!: number;
}
