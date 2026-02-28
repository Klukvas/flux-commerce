import { ObjectType, Field, Int } from '@nestjs/graphql';
import { CursorPageInfo } from '../../../common/graphql/cursor-page-info.type.js';
import { CollectionModel } from './collection.model.js';

@ObjectType()
export class CollectionEdge {
  @Field(() => CollectionModel)
  node!: CollectionModel;

  @Field(() => String)
  cursor!: string;
}

@ObjectType()
export class CollectionConnection {
  @Field(() => [CollectionEdge])
  edges!: CollectionEdge[];

  @Field(() => CursorPageInfo)
  pageInfo!: CursorPageInfo;

  @Field(() => Int)
  totalCount!: number;
}
