import { ObjectType, Field, ID, Int } from '@nestjs/graphql';

@ObjectType()
export class OrderItemModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  orderId!: string;

  @Field(() => String, { nullable: true })
  variantId?: string | null;

  @Field(() => String)
  sku!: string;

  @Field(() => String)
  productName!: string;

  @Field(() => String)
  variantName!: string;

  @Field(() => Int)
  quantity!: number;

  @Field(() => Int)
  unitPrice!: number;

  @Field(() => Int)
  taxAmount!: number;

  @Field(() => Int)
  discountAmount!: number;

  @Field(() => Int)
  lineTotal!: number;
}
