import { ObjectType, Field, ID, Int } from '@nestjs/graphql';
import { PaymentTransactionType, PaymentTransactionStatus } from '@prisma/client';
import './payment-enums.js';

@ObjectType()
export class PaymentTransactionModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  paymentIntentId!: string;

  @Field(() => PaymentTransactionType)
  type!: PaymentTransactionType;

  @Field(() => PaymentTransactionStatus)
  status!: PaymentTransactionStatus;

  @Field(() => Int)
  amount!: number;

  @Field(() => String)
  currencyCode!: string;

  @Field(() => String, { nullable: true })
  externalId?: string | null;

  @Field(() => String, { nullable: true })
  errorMessage?: string | null;
}
