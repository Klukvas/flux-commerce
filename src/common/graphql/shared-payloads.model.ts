import { ObjectType, Field, Int, registerEnumType } from '@nestjs/graphql';
import { UserError } from '../errors/user-error.interface.js';

@ObjectType()
export class FieldErrorType {
  @Field(() => String)
  field!: string;

  @Field(() => String)
  message!: string;
}

@ObjectType({ implements: () => UserError })
export class GqlValidationError extends UserError {
  declare code: string;

  @Field(() => [FieldErrorType], { nullable: true })
  fields?: FieldErrorType[];
}

@ObjectType({ implements: () => UserError })
export class GqlNotFoundError extends UserError {
  declare code: string;

  @Field(() => String)
  entity!: string;

  @Field(() => String)
  entityId!: string;
}

@ObjectType({ implements: () => UserError })
export class GqlInsufficientStockError extends UserError {
  declare code: string;

  @Field(() => String)
  variantId!: string;

  @Field(() => Int)
  requested!: number;

  @Field(() => Int)
  available!: number;
}

export enum CouponErrorReason {
  INVALID = 'INVALID',
  EXPIRED = 'EXPIRED',
  USAGE_LIMIT_REACHED = 'USAGE_LIMIT_REACHED',
  MINIMUM_NOT_MET = 'MINIMUM_NOT_MET',
  NOT_APPLICABLE = 'NOT_APPLICABLE',
}

registerEnumType(CouponErrorReason, { name: 'CouponErrorReason' });

@ObjectType({ implements: () => UserError })
export class GqlCouponError extends UserError {
  declare code: string;

  @Field(() => CouponErrorReason)
  reason!: CouponErrorReason;
}

// ── Phase 4: Checkout / Order / Payment Errors ──────────────

export enum CheckoutErrorReasonGql {
  CART_EMPTY = 'CART_EMPTY',
  INCOMPLETE_STEPS = 'INCOMPLETE_STEPS',
  PAYMENT_FAILED = 'PAYMENT_FAILED',
  INSUFFICIENT_STOCK = 'INSUFFICIENT_STOCK',
  PRICE_CHANGED = 'PRICE_CHANGED',
  SHIPPING_UNAVAILABLE = 'SHIPPING_UNAVAILABLE',
}

registerEnumType(CheckoutErrorReasonGql, { name: 'CheckoutErrorReason' });

@ObjectType({ implements: () => UserError })
export class GqlCheckoutError extends UserError {
  declare code: string;

  @Field(() => CheckoutErrorReasonGql)
  reason!: CheckoutErrorReasonGql;
}

@ObjectType({ implements: () => UserError })
export class GqlOrderStateError extends UserError {
  declare code: string;

  @Field(() => String)
  currentStatus!: string;

  @Field(() => [String])
  allowedTransitions!: string[];
}

@ObjectType({ implements: () => UserError })
export class GqlPaymentError extends UserError {
  declare code: string;
}

@ObjectType({ implements: () => UserError })
export class GqlReturnStateError extends UserError {
  declare code: string;

  @Field(() => String)
  currentStatus!: string;

  @Field(() => [String])
  allowedTransitions!: string[];
}
