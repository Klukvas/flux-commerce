import { ObjectType, Field, ID, Int } from '@nestjs/graphql';
import { ReturnItemReason, ReturnItemCondition } from './return-enums.js';

@ObjectType()
export class ReturnItemModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  returnRequestId!: string;

  @Field(() => String)
  orderItemId!: string;

  @Field(() => Int)
  quantity!: number;

  @Field(() => ReturnItemReason)
  reason!: ReturnItemReason;

  @Field(() => ReturnItemCondition, { nullable: true })
  condition?: ReturnItemCondition | null;

  @Field(() => String, { nullable: true })
  note?: string | null;

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Date)
  updatedAt!: Date;
}
