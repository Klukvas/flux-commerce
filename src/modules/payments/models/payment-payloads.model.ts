import { ObjectType, Field, createUnionType } from '@nestjs/graphql';
import {
  GqlNotFoundError,
  GqlPaymentError,
} from '../../../common/graphql/shared-payloads.model.js';
import { PaymentIntentModel } from './payment-intent.model.js';
import { RefundModel } from './refund.model.js';

@ObjectType()
export class PaymentIntentSuccess {
  @Field(() => PaymentIntentModel)
  paymentIntent!: PaymentIntentModel;
}

@ObjectType()
export class RefundPaymentSuccess {
  @Field(() => RefundModel)
  refund!: RefundModel;
}

export const RefundPaymentPayload = createUnionType({
  name: 'RefundPaymentPayload',
  types: () => [RefundPaymentSuccess, GqlNotFoundError, GqlPaymentError] as const,
  resolveType(value: { refund?: unknown; entity?: string; code?: string }) {
    if ('refund' in value) return RefundPaymentSuccess;
    if ('entity' in value) return GqlNotFoundError;
    return GqlPaymentError;
  },
});
