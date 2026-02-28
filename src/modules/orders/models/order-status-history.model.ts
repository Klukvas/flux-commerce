import { ObjectType, Field, ID } from '@nestjs/graphql';
import { OrderStatus } from '@prisma/client';
import './order-enums.js';

@ObjectType()
export class OrderStatusHistoryModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  orderId!: string;

  @Field(() => OrderStatus, { nullable: true })
  fromStatus?: OrderStatus | null;

  @Field(() => OrderStatus)
  toStatus!: OrderStatus;

  @Field(() => String, { nullable: true })
  note?: string | null;

  @Field(() => String, { nullable: true })
  changedBy?: string | null;

  @Field(() => Date)
  createdAt!: Date;
}
