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
