import { ObjectType, Field, Int, createUnionType } from '@nestjs/graphql';
import {
  GqlValidationError,
  GqlNotFoundError,
} from '../../../common/graphql/shared-payloads.model.js';

@ObjectType()
export class CarrierCityModel {
  @Field(() => String)
  ref!: string;

  @Field(() => String)
  name!: string;

  @Field(() => String)
  area!: string;
}

@ObjectType()
export class CarrierWarehouseModel {
  @Field(() => String)
  ref!: string;

  @Field(() => String)
  description!: string;

  @Field(() => Int)
  number!: number;

  @Field(() => String)
  cityRef!: string;
}

@ObjectType()
export class CarrierRateModel {
  @Field(() => Int)
  cost!: number;

  @Field(() => Int)
  estimatedDays!: number;

  @Field(() => String)
  serviceType!: string;

  @Field(() => String)
  description!: string;
}

@ObjectType()
export class TrackingResultModel {
  @Field(() => String)
  status!: string;

  @Field(() => Int)
  statusCode!: number;

  @Field(() => String, { nullable: true })
  deliveryDate?: string | null;

  @Field(() => String, { nullable: true })
  receivedBy?: string | null;
}

@ObjectType()
export class CreateShipmentSuccess {
  @Field(() => String)
  trackingNumber!: string;

  @Field(() => String)
  estimatedDeliveryDate!: string;

  @Field(() => Int)
  cost!: number;
}

export const CreateShipmentPayload = createUnionType({
  name: 'CreateShipmentPayload',
  types: () => [CreateShipmentSuccess, GqlValidationError, GqlNotFoundError] as const,
  resolveType(value: {
    trackingNumber?: unknown;
    fields?: unknown[];
    entity?: string;
  }) {
    if ('trackingNumber' in value) return CreateShipmentSuccess;
    if ('fields' in value) return GqlValidationError;
    return GqlNotFoundError;
  },
});
