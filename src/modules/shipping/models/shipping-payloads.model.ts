import { ObjectType, Field, createUnionType } from '@nestjs/graphql';
import {
  GqlValidationError,
  GqlNotFoundError,
} from '../../../common/graphql/shared-payloads.model.js';
import { ShippingZoneModel } from './shipping-zone.model.js';
import { ShippingMethodModel } from './shipping-method.model.js';
import { ShippingRateModel } from './shipping-rate.model.js';
import { FulfillmentModel } from './fulfillment.model.js';

@ObjectType()
export class CreateShippingZoneSuccess {
  @Field(() => ShippingZoneModel)
  shippingZone!: ShippingZoneModel;
}

@ObjectType()
export class CreateShippingMethodSuccess {
  @Field(() => ShippingMethodModel)
  shippingMethod!: ShippingMethodModel;
}

@ObjectType()
export class CreateShippingRateSuccess {
  @Field(() => ShippingRateModel)
  shippingRate!: ShippingRateModel;
}

@ObjectType()
export class CreateFulfillmentSuccess {
  @Field(() => FulfillmentModel)
  fulfillment!: FulfillmentModel;
}

@ObjectType()
export class UpdateFulfillmentStatusSuccess {
  @Field(() => FulfillmentModel)
  fulfillment!: FulfillmentModel;
}

export const CreateShippingZonePayload = createUnionType({
  name: 'CreateShippingZonePayload',
  types: () => [CreateShippingZoneSuccess, GqlValidationError] as const,
  resolveType(value: { shippingZone?: unknown }) {
    return 'shippingZone' in value ? CreateShippingZoneSuccess : GqlValidationError;
  },
});

export const CreateShippingMethodPayload = createUnionType({
  name: 'CreateShippingMethodPayload',
  types: () => [CreateShippingMethodSuccess, GqlValidationError] as const,
  resolveType(value: { shippingMethod?: unknown }) {
    return 'shippingMethod' in value ? CreateShippingMethodSuccess : GqlValidationError;
  },
});

export const CreateShippingRatePayload = createUnionType({
  name: 'CreateShippingRatePayload',
  types: () => [CreateShippingRateSuccess, GqlValidationError] as const,
  resolveType(value: { shippingRate?: unknown }) {
    return 'shippingRate' in value ? CreateShippingRateSuccess : GqlValidationError;
  },
});

export const CreateFulfillmentPayload = createUnionType({
  name: 'CreateFulfillmentPayload',
  types: () => [CreateFulfillmentSuccess, GqlValidationError, GqlNotFoundError] as const,
  resolveType(value: { fulfillment?: unknown; fields?: unknown[]; entity?: string }) {
    if ('fulfillment' in value) return CreateFulfillmentSuccess;
    if ('fields' in value) return GqlValidationError;
    return GqlNotFoundError;
  },
});

export const UpdateFulfillmentStatusPayload = createUnionType({
  name: 'UpdateFulfillmentStatusPayload',
  types: () => [UpdateFulfillmentStatusSuccess, GqlNotFoundError] as const,
  resolveType(value: { fulfillment?: unknown }) {
    return 'fulfillment' in value ? UpdateFulfillmentStatusSuccess : GqlNotFoundError;
  },
});
