import { ObjectType, Field, ID, Int } from '@nestjs/graphql';
import { GraphQLJSON } from 'graphql-scalars';

@ObjectType()
export class CartItemModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  cartId!: string;

  @Field(() => String)
  variantId!: string;

  @Field(() => Int)
  quantity!: number;

  @Field(() => GraphQLJSON, { nullable: true })
  metadata?: unknown;

  @Field(() => Int)
  unitPrice!: number;

  @Field(() => Int)
  lineTotal!: number;

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Date)
  updatedAt!: Date;
}
