import { ObjectType, Field, ID } from '@nestjs/graphql';
import { FulfillmentStatus } from '@prisma/client';
import './shipping-enums.js';

@ObjectType()
export class FulfillmentModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  orderId!: string;

  @Field(() => FulfillmentStatus)
  status!: FulfillmentStatus;

  @Field(() => String, { nullable: true })
  warehouseId?: string | null;

  @Field(() => String, { nullable: true })
  shippingMethodId?: string | null;

  @Field(() => String, { nullable: true })
  trackingNumber?: string | null;

  @Field(() => String, { nullable: true })
  trackingUrl?: string | null;

  @Field(() => Date, { nullable: true })
  shippedAt?: Date | null;

  @Field(() => Date, { nullable: true })
  deliveredAt?: Date | null;
}
