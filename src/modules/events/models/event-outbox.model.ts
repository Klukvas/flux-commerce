import { ObjectType, Field, ID, Int } from '@nestjs/graphql';
import { GraphQLJSON } from 'graphql-scalars';
import { EventOutboxStatus } from '@prisma/client';
import './events-enums.js';

@ObjectType()
export class EventOutboxModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  aggregateType!: string;

  @Field(() => String)
  aggregateId!: string;

  @Field(() => String)
  eventType!: string;

  @Field(() => Int)
  eventVersion!: number;

  @Field(() => GraphQLJSON)
  payload!: unknown;

  @Field(() => EventOutboxStatus)
  status!: EventOutboxStatus;

  @Field(() => Int)
  attempts!: number;

  @Field(() => String, { nullable: true })
  lastError?: string | null;

  @Field(() => Date, { nullable: true })
  publishedAt?: Date | null;

  @Field(() => Date)
  createdAt!: Date;
}
