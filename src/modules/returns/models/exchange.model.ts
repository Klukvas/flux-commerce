import { ObjectType, Field, ID } from '@nestjs/graphql';
import { ExchangeStatus } from './return-enums.js';

@ObjectType()
export class ExchangeModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  returnItemId!: string;

  @Field(() => String)
  newVariantId!: string;

  @Field(() => String, { nullable: true })
  newOrderItemId?: string | null;

  @Field(() => ExchangeStatus)
  status!: ExchangeStatus;

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Date)
  updatedAt!: Date;
}
