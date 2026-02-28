import { ObjectType, Field, createUnionType } from '@nestjs/graphql';
import {
  GqlValidationError,
  GqlNotFoundError,
  GqlOrderStateError,
  GqlPaymentError,
} from '../../../common/graphql/shared-payloads.model.js';
import { OrderModel } from './order.model.js';

@ObjectType()
export class OrderSuccess {
  @Field(() => OrderModel)
  order!: OrderModel;
}

@ObjectType()
export class CancelOrderSuccess {
  @Field(() => OrderModel)
  order!: OrderModel;
}

export const CancelOrderPayload = createUnionType({
  name: 'CancelOrderPayload',
  types: () =>
    [CancelOrderSuccess, GqlNotFoundError, GqlOrderStateError, GqlValidationError] as const,
  resolveType(value: {
    order?: unknown;
    entity?: string;
    currentStatus?: string;
    fields?: unknown[];
  }) {
    if ('order' in value) return CancelOrderSuccess;
    if ('currentStatus' in value) return GqlOrderStateError;
    if ('fields' in value) return GqlValidationError;
    return GqlNotFoundError;
  },
});

export const FulfillOrderPayload = createUnionType({
  name: 'FulfillOrderPayload',
  types: () => [OrderSuccess, GqlNotFoundError, GqlValidationError] as const,
  resolveType(value: { order?: unknown; entity?: string; fields?: unknown[] }) {
    if ('order' in value) return OrderSuccess;
    if ('fields' in value) return GqlValidationError;
    return GqlNotFoundError;
  },
});

export const RefundOrderPayload = createUnionType({
  name: 'RefundOrderPayload',
  types: () => [OrderSuccess, GqlNotFoundError, GqlPaymentError] as const,
  resolveType(value: { order?: unknown; entity?: string; code?: string }) {
    if ('order' in value) return OrderSuccess;
    if ('entity' in value) return GqlNotFoundError;
    return GqlPaymentError;
  },
});
