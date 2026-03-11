import { InputType, Field, Int } from '@nestjs/graphql';
import { ReturnRequestStatus } from '../models/return-enums.js';

@InputType()
export class ListReturnsInput {
  @Field(() => Int, { nullable: true, defaultValue: 20 })
  first?: number;

  @Field(() => String, { nullable: true })
  after?: string;

  @Field(() => ReturnRequestStatus, { nullable: true })
  status?: ReturnRequestStatus;

  @Field(() => String, { nullable: true })
  orderId?: string;

  @Field(() => Date, { nullable: true })
  dateFrom?: Date;

  @Field(() => Date, { nullable: true })
  dateTo?: Date;
}
