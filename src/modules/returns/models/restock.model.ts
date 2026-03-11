import { ObjectType, Field, ID, Int } from '@nestjs/graphql';

@ObjectType()
export class RestockModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  returnItemId!: string;

  @Field(() => String)
  variantId!: string;

  @Field(() => String)
  warehouseId!: string;

  @Field(() => Int)
  quantity!: number;

  @Field(() => Date)
  restockedAt!: Date;

  @Field(() => Date)
  createdAt!: Date;
}
