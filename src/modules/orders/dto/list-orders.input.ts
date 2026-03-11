import { InputType, Field, Int } from '@nestjs/graphql';
import { OrderStatus } from '@prisma/client';
import '../models/order-enums.js';

@InputType()
export class ListOrdersInput {
  @Field(() => Int, { nullable: true, defaultValue: 20 })
  first?: number;

  @Field(() => String, { nullable: true })
  after?: string;

  @Field(() => OrderStatus, { nullable: true })
  status?: OrderStatus;

  @Field(() => String, { nullable: true })
  search?: string;

  @Field(() => Date, { nullable: true })
  dateFrom?: Date;

  @Field(() => Date, { nullable: true })
  dateTo?: Date;
}
