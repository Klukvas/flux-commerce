import { ObjectType, Field, createUnionType } from '@nestjs/graphql';
import {
  GqlValidationError,
  GqlNotFoundError,
  GqlReturnStateError,
  GqlPaymentError,
} from '../../../common/graphql/shared-payloads.model.js';
import { ReturnRequestModel } from './return-request.model.js';

@ObjectType()
export class CreateReturnRequestSuccess {
  @Field(() => ReturnRequestModel)
  returnRequest!: ReturnRequestModel;
}

@ObjectType()
export class ApproveReturnSuccess {
  @Field(() => ReturnRequestModel)
  returnRequest!: ReturnRequestModel;
}

@ObjectType()
export class RejectReturnSuccess {
  @Field(() => ReturnRequestModel)
  returnRequest!: ReturnRequestModel;
}

@ObjectType()
export class RecordReturnShipmentSuccess {
  @Field(() => ReturnRequestModel)
  returnRequest!: ReturnRequestModel;
}

@ObjectType()
export class ReceiveReturnSuccess {
  @Field(() => ReturnRequestModel)
  returnRequest!: ReturnRequestModel;
}

@ObjectType()
export class CompleteInspectionSuccess {
  @Field(() => ReturnRequestModel)
  returnRequest!: ReturnRequestModel;
}

@ObjectType()
export class CancelReturnSuccess {
  @Field(() => ReturnRequestModel)
  returnRequest!: ReturnRequestModel;
}

export const CreateReturnRequestPayload = createUnionType({
  name: 'CreateReturnRequestPayload',
  types: () => [CreateReturnRequestSuccess, GqlValidationError, GqlNotFoundError] as const,
  resolveType(value: { returnRequest?: unknown; entity?: string; fields?: unknown[] }) {
    if ('returnRequest' in value) return CreateReturnRequestSuccess;
    if ('fields' in value) return GqlValidationError;
    return GqlNotFoundError;
  },
});

export const ApproveReturnPayload = createUnionType({
  name: 'ApproveReturnPayload',
  types: () => [ApproveReturnSuccess, GqlNotFoundError, GqlReturnStateError] as const,
  resolveType(value: { returnRequest?: unknown; entity?: string; currentStatus?: string }) {
    if ('returnRequest' in value) return ApproveReturnSuccess;
    if ('currentStatus' in value) return GqlReturnStateError;
    return GqlNotFoundError;
  },
});

export const RejectReturnPayload = createUnionType({
  name: 'RejectReturnPayload',
  types: () => [RejectReturnSuccess, GqlNotFoundError, GqlReturnStateError] as const,
  resolveType(value: { returnRequest?: unknown; entity?: string; currentStatus?: string }) {
    if ('returnRequest' in value) return RejectReturnSuccess;
    if ('currentStatus' in value) return GqlReturnStateError;
    return GqlNotFoundError;
  },
});

export const RecordReturnShipmentPayload = createUnionType({
  name: 'RecordReturnShipmentPayload',
  types: () =>
    [RecordReturnShipmentSuccess, GqlNotFoundError, GqlReturnStateError, GqlValidationError] as const,
  resolveType(value: {
    returnRequest?: unknown;
    entity?: string;
    currentStatus?: string;
    fields?: unknown[];
  }) {
    if ('returnRequest' in value) return RecordReturnShipmentSuccess;
    if ('currentStatus' in value) return GqlReturnStateError;
    if ('fields' in value) return GqlValidationError;
    return GqlNotFoundError;
  },
});

export const ReceiveReturnPayload = createUnionType({
  name: 'ReceiveReturnPayload',
  types: () => [ReceiveReturnSuccess, GqlNotFoundError, GqlReturnStateError] as const,
  resolveType(value: { returnRequest?: unknown; entity?: string; currentStatus?: string }) {
    if ('returnRequest' in value) return ReceiveReturnSuccess;
    if ('currentStatus' in value) return GqlReturnStateError;
    return GqlNotFoundError;
  },
});

export const CompleteInspectionPayload = createUnionType({
  name: 'CompleteInspectionPayload',
  types: () =>
    [
      CompleteInspectionSuccess,
      GqlNotFoundError,
      GqlReturnStateError,
      GqlValidationError,
      GqlPaymentError,
    ] as const,
  resolveType(value: {
    returnRequest?: unknown;
    entity?: string;
    currentStatus?: string;
    fields?: unknown[];
    code?: string;
  }) {
    if ('returnRequest' in value) return CompleteInspectionSuccess;
    if ('currentStatus' in value) return GqlReturnStateError;
    if ('fields' in value) return GqlValidationError;
    if ('entity' in value) return GqlNotFoundError;
    return GqlPaymentError;
  },
});

export const CancelReturnPayload = createUnionType({
  name: 'CancelReturnPayload',
  types: () => [CancelReturnSuccess, GqlNotFoundError, GqlReturnStateError] as const,
  resolveType(value: { returnRequest?: unknown; entity?: string; currentStatus?: string }) {
    if ('returnRequest' in value) return CancelReturnSuccess;
    if ('currentStatus' in value) return GqlReturnStateError;
    return GqlNotFoundError;
  },
});
