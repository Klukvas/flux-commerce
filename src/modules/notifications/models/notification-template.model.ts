import { ObjectType, Field, ID } from '@nestjs/graphql';
import { NotificationChannel } from '@prisma/client';
import './notification-enums.js';

@ObjectType()
export class NotificationTemplateModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  slug!: string;

  @Field(() => NotificationChannel)
  channel!: NotificationChannel;

  @Field(() => String, { nullable: true })
  subjectTemplate?: string | null;

  @Field(() => String)
  bodyTemplate!: string;

  @Field(() => String)
  locale!: string;

  @Field(() => Boolean)
  isActive!: boolean;

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Date)
  updatedAt!: Date;
}
