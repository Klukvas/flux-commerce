import { ObjectType, Field, ID, Int } from '@nestjs/graphql';
import { CheckoutStatus } from '@prisma/client';
import './checkout-enums.js';
import { AddressSnapshotModel } from './address-snapshot.model.js';
import { CheckoutStepStateModel } from './checkout-step-state.model.js';

@ObjectType()
export class CheckoutModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  cartId!: string;

  @Field(() => String, { nullable: true })
  customerId?: string | null;

  @Field(() => String, { nullable: true })
  email?: string | null;

  @Field(() => AddressSnapshotModel, { nullable: true })
  shippingAddress?: AddressSnapshotModel | null;

  @Field(() => AddressSnapshotModel, { nullable: true })
  billingAddress?: AddressSnapshotModel | null;

  @Field(() => String, { nullable: true })
  shippingMethodId?: string | null;

  @Field(() => Int)
  subtotal!: number;

  @Field(() => Int)
  shippingTotal!: number;

  @Field(() => Int)
  taxTotal!: number;

  @Field(() => Int)
  discountTotal!: number;

  @Field(() => Int)
  grandTotal!: number;

  @Field(() => String)
  currencyCode!: string;

  @Field(() => CheckoutStatus)
  status!: CheckoutStatus;

  @Field(() => Date)
  expiresAt!: Date;

  @Field(() => [CheckoutStepStateModel])
  steps!: CheckoutStepStateModel[];
}
