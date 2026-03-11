import { ObjectType, Field, ID, Int } from '@nestjs/graphql';
import { ReturnRequestStatus } from './return-enums.js';
import { ReturnItemModel } from './return-item.model.js';
import { ReturnShipmentModel } from './return-shipment.model.js';

@ObjectType()
export class ReturnRequestModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  orderId!: string;

  @Field(() => String, { nullable: true })
  customerId?: string | null;

  @Field(() => ReturnRequestStatus)
  status!: ReturnRequestStatus;

  @Field(() => String)
  reason!: string;

  @Field(() => String, { nullable: true })
  adminNotes?: string | null;

  @Field(() => Int, { nullable: true })
  refundAmount?: number | null;

  @Field(() => String, { nullable: true })
  currencyCode?: string | null;

  @Field(() => [ReturnItemModel])
  items!: ReturnItemModel[];

  @Field(() => ReturnShipmentModel, { nullable: true })
  shipment?: ReturnShipmentModel | null;

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Date)
  updatedAt!: Date;
}
