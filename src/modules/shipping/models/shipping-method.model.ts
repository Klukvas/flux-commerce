import { ObjectType, Field, ID, Int } from '@nestjs/graphql';

@ObjectType()
export class ShippingMethodModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  name!: string;

  @Field(() => String, { nullable: true })
  description?: string | null;

  @Field(() => String, { nullable: true })
  carrier?: string | null;

  @Field(() => Boolean)
  isActive!: boolean;

  @Field(() => Int, { nullable: true })
  minDeliveryDays?: number | null;

  @Field(() => Int, { nullable: true })
  maxDeliveryDays?: number | null;
}
