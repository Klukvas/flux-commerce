import { ObjectType, Field, createUnionType } from '@nestjs/graphql';
import {
  GqlValidationError,
  GqlNotFoundError,
} from '../../../common/graphql/shared-payloads.model.js';
import { CustomerProfileModel } from './customer-profile.model.js';
import { CustomerAddressModel } from './customer-address.model.js';
import { CustomerPreferenceModel } from './customer-preference.model.js';

// ── Profile Payloads ───────────────────────────────────────

@ObjectType()
export class UpdateProfileSuccess {
  @Field(() => CustomerProfileModel)
  profile!: CustomerProfileModel;
}

export const UpdateProfilePayload = createUnionType({
  name: 'UpdateProfilePayload',
  types: () => [UpdateProfileSuccess, GqlValidationError, GqlNotFoundError] as const,
  resolveType(value: { profile?: unknown; fields?: unknown[]; entity?: string }) {
    if ('profile' in value) return UpdateProfileSuccess;
    if ('fields' in value) return GqlValidationError;
    return GqlNotFoundError;
  },
});

// ── Address Payloads ───────────────────────────────────────

@ObjectType()
export class AddAddressSuccess {
  @Field(() => CustomerAddressModel)
  address!: CustomerAddressModel;
}

@ObjectType()
export class UpdateAddressSuccess {
  @Field(() => CustomerAddressModel)
  address!: CustomerAddressModel;
}

@ObjectType()
export class DeleteAddressSuccess {
  @Field(() => Boolean)
  success!: boolean;
}

export const AddAddressPayload = createUnionType({
  name: 'AddAddressPayload',
  types: () => [AddAddressSuccess, GqlValidationError] as const,
  resolveType(value: { address?: unknown; fields?: unknown[] }) {
    if ('address' in value) return AddAddressSuccess;
    return GqlValidationError;
  },
});

export const UpdateAddressPayload = createUnionType({
  name: 'UpdateAddressPayload',
  types: () => [UpdateAddressSuccess, GqlValidationError, GqlNotFoundError] as const,
  resolveType(value: { address?: unknown; fields?: unknown[]; entity?: string }) {
    if ('address' in value) return UpdateAddressSuccess;
    if ('fields' in value) return GqlValidationError;
    return GqlNotFoundError;
  },
});

export const DeleteAddressPayload = createUnionType({
  name: 'DeleteAddressPayload',
  types: () => [DeleteAddressSuccess, GqlNotFoundError] as const,
  resolveType(value: { success?: boolean; entity?: string }) {
    if ('success' in value) return DeleteAddressSuccess;
    return GqlNotFoundError;
  },
});

// ── Preferences Payloads ───────────────────────────────────

@ObjectType()
export class UpdatePreferencesSuccess {
  @Field(() => CustomerPreferenceModel)
  preferences!: CustomerPreferenceModel;
}

export const UpdatePreferencesPayload = createUnionType({
  name: 'UpdatePreferencesPayload',
  types: () => [UpdatePreferencesSuccess, GqlValidationError] as const,
  resolveType(value: { preferences?: unknown; fields?: unknown[] }) {
    if ('preferences' in value) return UpdatePreferencesSuccess;
    return GqlValidationError;
  },
});
