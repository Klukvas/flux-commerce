import { ObjectType, Field, createUnionType } from '@nestjs/graphql';
import {
  GqlValidationError,
  GqlNotFoundError,
  GqlCouponError,
  GqlInsufficientStockError,
} from '../../../common/graphql/shared-payloads.model.js';
import { CartModel } from './cart.model.js';

// ── Success Types ────────────────────────────────────────────

@ObjectType()
export class CreateCartSuccess {
  @Field(() => CartModel)
  cart!: CartModel;

  @Field(() => String)
  token!: string;
}

@ObjectType()
export class AddToCartSuccess {
  @Field(() => CartModel)
  cart!: CartModel;
}

@ObjectType()
export class UpdateCartItemSuccess {
  @Field(() => CartModel)
  cart!: CartModel;
}

@ObjectType()
export class RemoveCartItemSuccess {
  @Field(() => CartModel)
  cart!: CartModel;
}

@ObjectType()
export class ApplyCouponSuccess {
  @Field(() => CartModel)
  cart!: CartModel;
}

@ObjectType()
export class RemoveCouponSuccess {
  @Field(() => CartModel)
  cart!: CartModel;
}

@ObjectType()
export class ClearCartSuccess {
  @Field(() => Boolean)
  success!: boolean;
}

// ── Union Payloads ───────────────────────────────────────────

export const CreateCartPayload = createUnionType({
  name: 'CreateCartPayload',
  types: () => [CreateCartSuccess, GqlValidationError] as const,
  resolveType(value: { cart?: unknown; fields?: unknown[] }) {
    if ('cart' in value) return CreateCartSuccess;
    return GqlValidationError;
  },
});

export const AddToCartPayload = createUnionType({
  name: 'AddToCartPayload',
  types: () =>
    [AddToCartSuccess, GqlValidationError, GqlNotFoundError, GqlInsufficientStockError] as const,
  resolveType(value: { cart?: unknown; variantId?: string; fields?: unknown[]; entity?: string }) {
    if ('cart' in value) return AddToCartSuccess;
    if ('variantId' in value) return GqlInsufficientStockError;
    if ('fields' in value) return GqlValidationError;
    return GqlNotFoundError;
  },
});

export const UpdateCartItemPayload = createUnionType({
  name: 'UpdateCartItemPayload',
  types: () =>
    [
      UpdateCartItemSuccess,
      GqlValidationError,
      GqlNotFoundError,
      GqlInsufficientStockError,
    ] as const,
  resolveType(value: { cart?: unknown; variantId?: string; fields?: unknown[]; entity?: string }) {
    if ('cart' in value) return UpdateCartItemSuccess;
    if ('variantId' in value) return GqlInsufficientStockError;
    if ('fields' in value) return GqlValidationError;
    return GqlNotFoundError;
  },
});

export const RemoveCartItemPayload = createUnionType({
  name: 'RemoveCartItemPayload',
  types: () => [RemoveCartItemSuccess, GqlNotFoundError] as const,
  resolveType(value: { cart?: unknown; entity?: string }) {
    if ('cart' in value) return RemoveCartItemSuccess;
    return GqlNotFoundError;
  },
});

export const ApplyCouponPayload = createUnionType({
  name: 'ApplyCouponPayload',
  types: () => [ApplyCouponSuccess, GqlNotFoundError, GqlCouponError] as const,
  resolveType(value: { cart?: unknown; reason?: string; entity?: string }) {
    if ('cart' in value) return ApplyCouponSuccess;
    if ('reason' in value) return GqlCouponError;
    return GqlNotFoundError;
  },
});

export const RemoveCouponPayload = createUnionType({
  name: 'RemoveCouponPayload',
  types: () => [RemoveCouponSuccess, GqlNotFoundError] as const,
  resolveType(value: { cart?: unknown; entity?: string }) {
    if ('cart' in value) return RemoveCouponSuccess;
    return GqlNotFoundError;
  },
});

export const ClearCartPayload = createUnionType({
  name: 'ClearCartPayload',
  types: () => [ClearCartSuccess, GqlNotFoundError] as const,
  resolveType(value: { success?: boolean; entity?: string }) {
    if ('success' in value) return ClearCartSuccess;
    return GqlNotFoundError;
  },
});
