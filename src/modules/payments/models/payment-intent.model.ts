import { ObjectType, Field, ID, Int } from '@nestjs/graphql';
import { PaymentIntentStatus } from '@prisma/client';
import './payment-enums.js';

@ObjectType()
export class PaymentIntentModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  orderId!: string;

  @Field(() => String)
  provider!: string;

  @Field(() => String, { nullable: true })
  externalId?: string | null;

  @Field(() => PaymentIntentStatus)
  status!: PaymentIntentStatus;

  @Field(() => Int)
  amount!: number;

  @Field(() => String)
  currencyCode!: string;
}
