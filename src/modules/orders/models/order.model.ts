import { ObjectType, Field, ID, Int } from '@nestjs/graphql';
import { GraphQLJSON } from 'graphql-scalars';
import { OrderStatus } from '@prisma/client';
import './order-enums.js';
import { OrderItemModel } from './order-item.model.js';
import { OrderAddressSnapshotModel } from './order-address-snapshot.model.js';
import { OrderStatusHistoryModel } from './order-status-history.model.js';

@ObjectType()
export class OrderModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  number!: string;

  @Field(() => String, { nullable: true })
  customerId?: string | null;

  @Field(() => String)
  email!: string;

  @Field(() => OrderStatus)
  status!: OrderStatus;

  @Field(() => OrderAddressSnapshotModel)
  shippingAddress!: OrderAddressSnapshotModel;

  @Field(() => OrderAddressSnapshotModel)
  billingAddress!: OrderAddressSnapshotModel;

  @Field(() => String)
  shippingMethodName!: string;

  @Field(() => Int)
  subtotal!: number;

  @Field(() => Int)
  shippingTotal!: number;

  @Field(() => Int)
  taxTotal!: number;

  @Field(() => Int)
  discountTotal!: number;

  @Field(() => Int)
  grandTotal!: number;

  @Field(() => String)
  currencyCode!: string;

  @Field(() => String, { nullable: true })
  notes?: string | null;

  @Field(() => GraphQLJSON, { nullable: true })
  metadata?: unknown;

  @Field(() => Date)
  placedAt!: Date;

  @Field(() => [OrderItemModel])
  items!: OrderItemModel[];

  @Field(() => [OrderStatusHistoryModel])
  statusHistory!: OrderStatusHistoryModel[];
}
