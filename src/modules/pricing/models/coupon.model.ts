import { ObjectType, Field, ID, Int } from '@nestjs/graphql';

@ObjectType()
export class CouponModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  discountId!: string;

  @Field(() => String)
  code!: string;

  @Field(() => Int, { nullable: true })
  usageLimit?: number | null;

  @Field(() => Int)
  usageCount!: number;

  @Field(() => Int, { nullable: true })
  usageLimitPerCustomer?: number | null;

  @Field(() => Boolean)
  isActive!: boolean;

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Date)
  updatedAt!: Date;
}
