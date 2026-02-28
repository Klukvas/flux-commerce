import { ObjectType, Field, ID, Int } from '@nestjs/graphql';
import { GraphQLJSON } from 'graphql-scalars';
import { WebhookDeliveryStatus } from '@prisma/client';
import './events-enums.js';

@ObjectType()
export class WebhookDeliveryModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  webhookSubscriptionId!: string;

  @Field(() => String)
  eventOutboxId!: string;

  @Field(() => WebhookDeliveryStatus)
  status!: WebhookDeliveryStatus;

  @Field(() => Int, { nullable: true })
  httpStatusCode?: number | null;

  @Field(() => GraphQLJSON)
  requestBody!: unknown;

  @Field(() => String, { nullable: true })
  responseBody?: string | null;

  @Field(() => Int)
  attempts!: number;

  @Field(() => Date, { nullable: true })
  nextRetryAt?: Date | null;

  @Field(() => String, { nullable: true })
  lastError?: string | null;

  @Field(() => Date)
  createdAt!: Date;
}
