jest.mock('@nestjs/graphql', () => {
  const actual = jest.requireActual('@nestjs/graphql');
  if (!(globalThis as Record<string, unknown>).__authResolveTypeFns) {
    (globalThis as Record<string, unknown>).__authResolveTypeFns = {};
  }
  return {
    ...actual,
    createUnionType: (config: {
      name: string;
      resolveType: (value: Record<string, unknown>) => unknown;
      types: () => unknown[];
    }) => {
      const fns = (globalThis as Record<string, unknown>).__authResolveTypeFns as Record<
        string,
        (value: Record<string, unknown>) => unknown
      >;
      fns[config.name] = config.resolveType;
      return Symbol(config.name);
    },
  };
});

const resolveTypeFns = (() => {
  if (!(globalThis as Record<string, unknown>).__authResolveTypeFns) {
    (globalThis as Record<string, unknown>).__authResolveTypeFns = {};
  }
  return (globalThis as Record<string, unknown>).__authResolveTypeFns as Record<
    string,
    (value: Record<string, unknown>) => unknown
  >;
})();

import './auth-payloads.model';
import {
  RegisterSuccess,
  LoginSuccess,
  AdminLoginSuccess,
  RefreshTokenSuccess,
  ResetPasswordSuccess,
  AuthenticationError,
} from './auth-payloads.model';
import {
  GqlValidationError,
  GqlNotFoundError,
} from '../../../common/graphql/shared-payloads.model';

describe('Success classes', () => {
  it('should instantiate all success types', () => {
    expect(new RegisterSuccess()).toBeDefined();
    expect(new LoginSuccess()).toBeDefined();
    expect(new AdminLoginSuccess()).toBeDefined();
    expect(new RefreshTokenSuccess()).toBeDefined();
    expect(new ResetPasswordSuccess()).toBeDefined();
    expect(new AuthenticationError()).toBeDefined();
  });
});

describe('resolveType functions', () => {
  // ── RegisterPayload ─────────────────────────────────────────

  it('RegisterPayload resolves to RegisterSuccess when accessToken present', () => {
    const resolveType = resolveTypeFns['RegisterPayload'];
    expect(resolveType({ accessToken: 'tok' })).toBe(RegisterSuccess);
  });

  it('RegisterPayload resolves to GqlValidationError when fields present', () => {
    const resolveType = resolveTypeFns['RegisterPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  it('RegisterPayload resolves to AuthenticationError for other values', () => {
    const resolveType = resolveTypeFns['RegisterPayload'];
    expect(resolveType({ code: 'ALREADY_EXISTS' })).toBe(AuthenticationError);
  });

  // ── LoginPayload ────────────────────────────────────────────

  it('LoginPayload resolves to LoginSuccess when accessToken present', () => {
    const resolveType = resolveTypeFns['LoginPayload'];
    expect(resolveType({ accessToken: 'tok' })).toBe(LoginSuccess);
  });

  it('LoginPayload resolves to AuthenticationError for other values', () => {
    const resolveType = resolveTypeFns['LoginPayload'];
    expect(resolveType({ code: 'INVALID' })).toBe(AuthenticationError);
  });

  // ── AdminLoginPayload ───────────────────────────────────────

  it('AdminLoginPayload resolves to AdminLoginSuccess when accessToken present', () => {
    const resolveType = resolveTypeFns['AdminLoginPayload'];
    expect(resolveType({ accessToken: 'tok' })).toBe(AdminLoginSuccess);
  });

  it('AdminLoginPayload resolves to AuthenticationError for other values', () => {
    const resolveType = resolveTypeFns['AdminLoginPayload'];
    expect(resolveType({ code: 'INVALID' })).toBe(AuthenticationError);
  });

  // ── RefreshTokenPayload ─────────────────────────────────────

  it('RefreshTokenPayload resolves to RefreshTokenSuccess when accessToken present', () => {
    const resolveType = resolveTypeFns['RefreshTokenPayload'];
    expect(resolveType({ accessToken: 'tok' })).toBe(RefreshTokenSuccess);
  });

  it('RefreshTokenPayload resolves to AuthenticationError for other values', () => {
    const resolveType = resolveTypeFns['RefreshTokenPayload'];
    expect(resolveType({ code: 'EXPIRED' })).toBe(AuthenticationError);
  });

  // ── ResetPasswordPayload ────────────────────────────────────

  it('ResetPasswordPayload resolves to ResetPasswordSuccess when success present', () => {
    const resolveType = resolveTypeFns['ResetPasswordPayload'];
    expect(resolveType({ success: true })).toBe(ResetPasswordSuccess);
  });

  it('ResetPasswordPayload resolves to GqlValidationError when fields present', () => {
    const resolveType = resolveTypeFns['ResetPasswordPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  it('ResetPasswordPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['ResetPasswordPayload'];
    expect(resolveType({ entity: 'Customer' })).toBe(GqlNotFoundError);
  });
});
