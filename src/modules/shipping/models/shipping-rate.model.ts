import { ObjectType, Field, ID, Int } from '@nestjs/graphql';

@ObjectType()
export class ShippingRateModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  shippingMethodId!: string;

  @Field(() => String)
  shippingZoneId!: string;

  @Field(() => Int, { nullable: true })
  minOrderAmount?: number | null;

  @Field(() => Int, { nullable: true })
  maxOrderAmount?: number | null;

  @Field(() => Int)
  price!: number;

  @Field(() => String)
  currencyCode!: string;
}
