import { ObjectType, Field, ID, Int } from '@nestjs/graphql';

@ObjectType()
export class ShippingMethodQuote {
  @Field(() => ID)
  shippingMethodId!: string;

  @Field(() => String)
  name!: string;

  @Field(() => String, { nullable: true })
  description?: string | null;

  @Field(() => String, { nullable: true })
  carrier?: string | null;

  @Field(() => Int)
  price!: number;

  @Field(() => String)
  currencyCode!: string;

  @Field(() => Int, { nullable: true })
  minDeliveryDays?: number | null;

  @Field(() => Int, { nullable: true })
  maxDeliveryDays?: number | null;
}
