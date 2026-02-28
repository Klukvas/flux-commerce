import { ObjectType, Field, ID, Int } from '@nestjs/graphql';
import { GraphQLJSON } from 'graphql-scalars';
import { CartStatusGql } from './cart-enums.js';
import { CartItemModel } from './cart-item.model.js';

@ObjectType()
export class CartModel {
  @Field(() => ID)
  id!: string;

  // token is NOT exposed via GraphQL for security; only returned in CreateCartPayload
  token!: string;

  @Field(() => String, { nullable: true })
  customerId?: string | null;

  @Field(() => String)
  currencyCode!: string;

  @Field(() => CartStatusGql)
  status!: CartStatusGql;

  @Field(() => GraphQLJSON, { nullable: true })
  metadata?: unknown;

  @Field(() => Date, { nullable: true })
  expiresAt?: Date | null;

  @Field(() => [CartItemModel])
  items!: CartItemModel[];

  @Field(() => Int)
  subtotal!: number;

  @Field(() => Int)
  discountTotal!: number;

  @Field(() => Int)
  total!: number;

  @Field(() => Int)
  itemCount!: number;

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Date)
  updatedAt!: Date;
}
