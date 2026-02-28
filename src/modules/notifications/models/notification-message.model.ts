import { ObjectType, Field, ID } from '@nestjs/graphql';
import { GraphQLJSON } from 'graphql-scalars';
import { NotificationChannel, NotificationMessageStatus } from '@prisma/client';
import './notification-enums.js';
import { NotificationLogModel } from './notification-log.model.js';

@ObjectType()
export class NotificationMessageModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String, { nullable: true })
  templateId?: string | null;

  @Field(() => NotificationChannel)
  channel!: NotificationChannel;

  @Field(() => String)
  recipient!: string;

  @Field(() => String, { nullable: true })
  subject?: string | null;

  @Field(() => String)
  body!: string;

  @Field(() => NotificationMessageStatus)
  status!: NotificationMessageStatus;

  @Field(() => GraphQLJSON, { nullable: true })
  context?: unknown;

  @Field(() => Date, { nullable: true })
  sentAt?: Date | null;

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => [NotificationLogModel], { nullable: true })
  logs?: NotificationLogModel[];
}
