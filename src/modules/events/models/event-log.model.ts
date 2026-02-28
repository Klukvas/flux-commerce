import { ObjectType, Field, ID, Int } from '@nestjs/graphql';
import { GraphQLJSON } from 'graphql-scalars';
import { CursorPageInfo } from '../../../common/graphql/cursor-page-info.type.js';

@ObjectType()
export class EventLogModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  eventType!: string;

  @Field(() => String)
  aggregateType!: string;

  @Field(() => String)
  aggregateId!: string;

  @Field(() => String, { nullable: true })
  actorType?: string | null;

  @Field(() => String, { nullable: true })
  actorId?: string | null;

  @Field(() => GraphQLJSON)
  payload!: unknown;

  @Field(() => Date)
  createdAt!: Date;
}

@ObjectType()
export class EventLogEdge {
  @Field(() => EventLogModel)
  node!: EventLogModel;

  @Field(() => String)
  cursor!: string;
}

@ObjectType()
export class EventLogConnection {
  @Field(() => [EventLogEdge])
  edges!: EventLogEdge[];

  @Field(() => CursorPageInfo)
  pageInfo!: CursorPageInfo;

  @Field(() => Int)
  totalCount!: number;
}
