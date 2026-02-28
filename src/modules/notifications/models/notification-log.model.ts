import { ObjectType, Field, ID } from '@nestjs/graphql';
import { GraphQLJSON } from 'graphql-scalars';
import { NotificationLogEvent } from '@prisma/client';
import './notification-enums.js';

@ObjectType()
export class NotificationLogModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  notificationMessageId!: string;

  @Field(() => NotificationLogEvent)
  event!: NotificationLogEvent;

  @Field(() => GraphQLJSON, { nullable: true })
  providerResponse?: unknown;

  @Field(() => String, { nullable: true })
  errorMessage?: string | null;

  @Field(() => Date)
  createdAt!: Date;
}
