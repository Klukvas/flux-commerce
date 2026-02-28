import { ObjectType, Field, createUnionType } from '@nestjs/graphql';
import {
  GqlValidationError,
  GqlNotFoundError,
  GqlCheckoutError,
  GqlInsufficientStockError,
} from '../../../common/graphql/shared-payloads.model.js';
import { CheckoutModel } from './checkout.model.js';
import { OrderModel } from '../../orders/models/order.model.js';
import { PaymentIntentModel } from '../../payments/models/payment-intent.model.js';

@ObjectType()
export class CreateCheckoutSuccess {
  @Field(() => CheckoutModel)
  checkout!: CheckoutModel;
}

@ObjectType()
export class CheckoutStepSuccess {
  @Field(() => CheckoutModel)
  checkout!: CheckoutModel;
}

@ObjectType()
export class FinalizeCheckoutSuccess {
  @Field(() => OrderModel)
  order!: OrderModel;

  @Field(() => PaymentIntentModel)
  paymentIntent!: PaymentIntentModel;
}

export const CreateCheckoutPayload = createUnionType({
  name: 'CreateCheckoutPayload',
  types: () => [CreateCheckoutSuccess, GqlValidationError, GqlCheckoutError] as const,
  resolveType(value: { checkout?: unknown; fields?: unknown[]; reason?: string }) {
    if ('checkout' in value) return CreateCheckoutSuccess;
    if ('fields' in value) return GqlValidationError;
    return GqlCheckoutError;
  },
});

export const CheckoutStepPayload = createUnionType({
  name: 'CheckoutStepPayload',
  types: () =>
    [CheckoutStepSuccess, GqlNotFoundError, GqlValidationError, GqlCheckoutError] as const,
  resolveType(value: { checkout?: unknown; entity?: string; fields?: unknown[]; reason?: string }) {
    if ('checkout' in value) return CheckoutStepSuccess;
    if ('fields' in value) return GqlValidationError;
    if ('entity' in value) return GqlNotFoundError;
    return GqlCheckoutError;
  },
});

export const FinalizeCheckoutPayload = createUnionType({
  name: 'FinalizeCheckoutPayload',
  types: () =>
    [
      FinalizeCheckoutSuccess,
      GqlNotFoundError,
      GqlCheckoutError,
      GqlInsufficientStockError,
    ] as const,
  resolveType(value: { order?: unknown; entity?: string; reason?: string; variantId?: string }) {
    if ('order' in value) return FinalizeCheckoutSuccess;
    if ('variantId' in value) return GqlInsufficientStockError;
    if ('entity' in value) return GqlNotFoundError;
    return GqlCheckoutError;
  },
});
