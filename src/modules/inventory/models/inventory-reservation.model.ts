import { ObjectType, Field, ID, Int } from '@nestjs/graphql';
import { ReservationStatusGql } from './inventory-enums.js';

@ObjectType()
export class InventoryReservationModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  stockLevelId!: string;

  @Field(() => String, { nullable: true })
  orderId?: string | null;

  @Field(() => String, { nullable: true })
  checkoutId?: string | null;

  @Field(() => Int)
  quantity!: number;

  @Field(() => ReservationStatusGql)
  status!: ReservationStatusGql;

  @Field(() => Date)
  expiresAt!: Date;

  @Field(() => Date)
  createdAt!: Date;
}
