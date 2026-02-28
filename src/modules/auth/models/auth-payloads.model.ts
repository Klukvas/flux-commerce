import { ObjectType, Field, createUnionType } from '@nestjs/graphql';
import { UserError } from '../../../common/errors/user-error.interface.js';
import { CustomerModel } from './customer.model.js';
import { AdminUserModel } from './admin-user.model.js';

// ── Success Types ──────────────────────────────────────────

@ObjectType()
export class RegisterSuccess {
  @Field(() => CustomerModel)
  customer!: CustomerModel;

  @Field(() => String)
  accessToken!: string;
}

@ObjectType()
export class LoginSuccess {
  @Field(() => CustomerModel)
  customer!: CustomerModel;

  @Field(() => String)
  accessToken!: string;
}

@ObjectType()
export class AdminLoginSuccess {
  @Field(() => AdminUserModel)
  admin!: AdminUserModel;

  @Field(() => String)
  accessToken!: string;
}

@ObjectType()
export class RefreshTokenSuccess {
  @Field(() => String)
  accessToken!: string;
}

@ObjectType()
export class RequestPasswordResetSuccess {
  @Field(() => Boolean)
  success!: boolean;
}

@ObjectType()
export class ResetPasswordSuccess {
  @Field(() => Boolean)
  success!: boolean;
}

@ObjectType()
export class LogoutPayload {
  @Field(() => Boolean)
  success!: boolean;
}

// ── Error Types ────────────────────────────────────────────

@ObjectType({ implements: () => UserError })
export class AuthenticationError extends UserError {
  declare code: string;
}

@ObjectType({ implements: () => UserError })
export class GqlValidationError extends UserError {
  declare code: string;

  @Field(() => [FieldErrorType], { nullable: true })
  fields?: FieldErrorType[];
}

@ObjectType()
export class FieldErrorType {
  @Field(() => String)
  field!: string;

  @Field(() => String)
  message!: string;
}

@ObjectType({ implements: () => UserError })
export class GqlNotFoundError extends UserError {
  declare code: string;
}

// ── Union Types ────────────────────────────────────────────

export const RegisterPayload = createUnionType({
  name: 'RegisterPayload',
  types: () => [RegisterSuccess, GqlValidationError, AuthenticationError] as const,
  resolveType(value: { accessToken?: string; code?: string; fields?: unknown[] }) {
    if ('accessToken' in value) return RegisterSuccess;
    if ('fields' in value) return GqlValidationError;
    return AuthenticationError;
  },
});

export const LoginPayload = createUnionType({
  name: 'LoginPayload',
  types: () => [LoginSuccess, AuthenticationError] as const,
  resolveType(value: { accessToken?: string }) {
    if ('accessToken' in value) return LoginSuccess;
    return AuthenticationError;
  },
});

export const AdminLoginPayload = createUnionType({
  name: 'AdminLoginPayload',
  types: () => [AdminLoginSuccess, AuthenticationError] as const,
  resolveType(value: { accessToken?: string }) {
    if ('accessToken' in value) return AdminLoginSuccess;
    return AuthenticationError;
  },
});

export const RefreshTokenPayload = createUnionType({
  name: 'RefreshTokenPayload',
  types: () => [RefreshTokenSuccess, AuthenticationError] as const,
  resolveType(value: { accessToken?: string }) {
    if ('accessToken' in value) return RefreshTokenSuccess;
    return AuthenticationError;
  },
});

export const ResetPasswordPayload = createUnionType({
  name: 'ResetPasswordPayload',
  types: () => [ResetPasswordSuccess, GqlValidationError, GqlNotFoundError] as const,
  resolveType(value: { success?: boolean; code?: string; fields?: unknown[] }) {
    if ('success' in value) return ResetPasswordSuccess;
    if ('fields' in value) return GqlValidationError;
    return GqlNotFoundError;
  },
});
