jest.mock('@nestjs/graphql', () => {
  const actual = jest.requireActual('@nestjs/graphql');
  if (!(globalThis as Record<string, unknown>).__customerProfileResolveTypeFns) {
    (globalThis as Record<string, unknown>).__customerProfileResolveTypeFns = {};
  }
  return {
    ...actual,
    createUnionType: (config: {
      name: string;
      resolveType: (value: Record<string, unknown>) => unknown;
      types: () => unknown[];
    }) => {
      const fns = (globalThis as Record<string, unknown>).__customerProfileResolveTypeFns as Record<
        string,
        (value: Record<string, unknown>) => unknown
      >;
      fns[config.name] = config.resolveType;
      return Symbol(config.name);
    },
  };
});

const resolveTypeFns = (() => {
  if (!(globalThis as Record<string, unknown>).__customerProfileResolveTypeFns) {
    (globalThis as Record<string, unknown>).__customerProfileResolveTypeFns = {};
  }
  return (globalThis as Record<string, unknown>).__customerProfileResolveTypeFns as Record<
    string,
    (value: Record<string, unknown>) => unknown
  >;
})();

import './customer-profile-payloads.model';
import {
  UpdateProfileSuccess,
  AddAddressSuccess,
  UpdateAddressSuccess,
  DeleteAddressSuccess,
  UpdatePreferencesSuccess,
} from './customer-profile-payloads.model';
import {
  GqlValidationError,
  GqlNotFoundError,
} from '../../../common/graphql/shared-payloads.model';

describe('Success classes', () => {
  it('should instantiate all success types', () => {
    expect(new UpdateProfileSuccess()).toBeDefined();
    expect(new AddAddressSuccess()).toBeDefined();
    expect(new UpdateAddressSuccess()).toBeDefined();
    expect(new DeleteAddressSuccess()).toBeDefined();
    expect(new UpdatePreferencesSuccess()).toBeDefined();
  });
});

describe('resolveType functions', () => {
  // ── UpdateProfilePayload ────────────────────────────────────

  it('UpdateProfilePayload resolves to UpdateProfileSuccess when profile present', () => {
    const resolveType = resolveTypeFns['UpdateProfilePayload'];
    expect(resolveType({ profile: {} })).toBe(UpdateProfileSuccess);
  });

  it('UpdateProfilePayload resolves to GqlValidationError when fields present', () => {
    const resolveType = resolveTypeFns['UpdateProfilePayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  it('UpdateProfilePayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['UpdateProfilePayload'];
    expect(resolveType({ entity: 'CustomerProfile' })).toBe(GqlNotFoundError);
  });

  // ── AddAddressPayload ───────────────────────────────────────

  it('AddAddressPayload resolves to AddAddressSuccess when address present', () => {
    const resolveType = resolveTypeFns['AddAddressPayload'];
    expect(resolveType({ address: {} })).toBe(AddAddressSuccess);
  });

  it('AddAddressPayload resolves to GqlValidationError for other values', () => {
    const resolveType = resolveTypeFns['AddAddressPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  // ── UpdateAddressPayload ────────────────────────────────────

  it('UpdateAddressPayload resolves to UpdateAddressSuccess when address present', () => {
    const resolveType = resolveTypeFns['UpdateAddressPayload'];
    expect(resolveType({ address: {} })).toBe(UpdateAddressSuccess);
  });

  it('UpdateAddressPayload resolves to GqlValidationError when fields present', () => {
    const resolveType = resolveTypeFns['UpdateAddressPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  it('UpdateAddressPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['UpdateAddressPayload'];
    expect(resolveType({ entity: 'CustomerAddress' })).toBe(GqlNotFoundError);
  });

  // ── DeleteAddressPayload ────────────────────────────────────

  it('DeleteAddressPayload resolves to DeleteAddressSuccess when success present', () => {
    const resolveType = resolveTypeFns['DeleteAddressPayload'];
    expect(resolveType({ success: true })).toBe(DeleteAddressSuccess);
  });

  it('DeleteAddressPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['DeleteAddressPayload'];
    expect(resolveType({ entity: 'CustomerAddress' })).toBe(GqlNotFoundError);
  });

  // ── UpdatePreferencesPayload ────────────────────────────────

  it('UpdatePreferencesPayload resolves to UpdatePreferencesSuccess when preferences present', () => {
    const resolveType = resolveTypeFns['UpdatePreferencesPayload'];
    expect(resolveType({ preferences: {} })).toBe(UpdatePreferencesSuccess);
  });

  it('UpdatePreferencesPayload resolves to GqlValidationError for other values', () => {
    const resolveType = resolveTypeFns['UpdatePreferencesPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });
});
