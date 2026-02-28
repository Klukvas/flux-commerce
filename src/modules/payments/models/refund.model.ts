import { ObjectType, Field, ID, Int } from '@nestjs/graphql';
import { RefundStatus } from '@prisma/client';
import './payment-enums.js';

@ObjectType()
export class RefundModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  orderId!: string;

  @Field(() => String, { nullable: true })
  paymentTransactionId?: string | null;

  @Field(() => Int)
  amount!: number;

  @Field(() => String)
  currencyCode!: string;

  @Field(() => String, { nullable: true })
  reason?: string | null;

  @Field(() => RefundStatus)
  status!: RefundStatus;

  @Field(() => Date, { nullable: true })
  processedAt?: Date | null;
}
