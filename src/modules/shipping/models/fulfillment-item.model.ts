import { ObjectType, Field, ID, Int } from '@nestjs/graphql';

@ObjectType()
export class FulfillmentItemModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  fulfillmentId!: string;

  @Field(() => String)
  orderItemId!: string;

  @Field(() => Int)
  quantity!: number;
}
