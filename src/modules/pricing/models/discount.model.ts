import { ObjectType, Field, ID, Int } from '@nestjs/graphql';
import { GraphQLJSON } from 'graphql-scalars';
import { DiscountTypeGql, DiscountScopeGql } from './pricing-enums.js';

@ObjectType()
export class DiscountModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  name!: string;

  @Field(() => DiscountTypeGql)
  type!: DiscountTypeGql;

  @Field(() => Int)
  value!: number;

  @Field(() => DiscountScopeGql)
  scope!: DiscountScopeGql;

  @Field(() => Int, { nullable: true })
  minimumOrderAmount?: number | null;

  @Field(() => Int, { nullable: true })
  maximumDiscountAmount?: number | null;

  @Field(() => Date, { nullable: true })
  startsAt?: Date | null;

  @Field(() => Date, { nullable: true })
  endsAt?: Date | null;

  @Field(() => Boolean)
  isActive!: boolean;

  @Field(() => GraphQLJSON, { nullable: true })
  metadata?: unknown;

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Date)
  updatedAt!: Date;
}
