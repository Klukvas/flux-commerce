jest.mock('@nestjs/graphql', () => {
  const actual = jest.requireActual('@nestjs/graphql');
  if (!(globalThis as Record<string, unknown>).__attributesResolveTypeFns) {
    (globalThis as Record<string, unknown>).__attributesResolveTypeFns = {};
  }
  return {
    ...actual,
    createUnionType: (config: {
      name: string;
      resolveType: (value: Record<string, unknown>) => unknown;
      types: () => unknown[];
    }) => {
      const fns = (globalThis as Record<string, unknown>).__attributesResolveTypeFns as Record<
        string,
        (value: Record<string, unknown>) => unknown
      >;
      fns[config.name] = config.resolveType;
      return Symbol(config.name);
    },
  };
});

const resolveTypeFns = (() => {
  if (!(globalThis as Record<string, unknown>).__attributesResolveTypeFns) {
    (globalThis as Record<string, unknown>).__attributesResolveTypeFns = {};
  }
  return (globalThis as Record<string, unknown>).__attributesResolveTypeFns as Record<
    string,
    (value: Record<string, unknown>) => unknown
  >;
})();

import './attribute-payloads.model';
import {
  CreateAttributeDefinitionSuccess,
  UpdateAttributeDefinitionSuccess,
  DeleteAttributeDefinitionSuccess,
  CreateAttributeOptionSuccess,
  UpdateAttributeOptionSuccess,
  DeleteAttributeOptionSuccess,
} from './attribute-payloads.model';
import {
  GqlValidationError,
  GqlNotFoundError,
} from '../../../common/graphql/shared-payloads.model';

describe('Success classes', () => {
  it('should instantiate all success types', () => {
    expect(new CreateAttributeDefinitionSuccess()).toBeDefined();
    expect(new UpdateAttributeDefinitionSuccess()).toBeDefined();
    expect(new DeleteAttributeDefinitionSuccess()).toBeDefined();
    expect(new CreateAttributeOptionSuccess()).toBeDefined();
    expect(new UpdateAttributeOptionSuccess()).toBeDefined();
    expect(new DeleteAttributeOptionSuccess()).toBeDefined();
  });
});

describe('resolveType functions', () => {
  // ── CreateAttributeDefinitionPayload ────────────────────────

  it('CreateAttributeDefinitionPayload resolves to CreateAttributeDefinitionSuccess when definition present', () => {
    const resolveType = resolveTypeFns['CreateAttributeDefinitionPayload'];
    expect(resolveType({ definition: {} })).toBe(CreateAttributeDefinitionSuccess);
  });

  it('CreateAttributeDefinitionPayload resolves to GqlValidationError for other values', () => {
    const resolveType = resolveTypeFns['CreateAttributeDefinitionPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  // ── UpdateAttributeDefinitionPayload ────────────────────────

  it('UpdateAttributeDefinitionPayload resolves to UpdateAttributeDefinitionSuccess when definition present', () => {
    const resolveType = resolveTypeFns['UpdateAttributeDefinitionPayload'];
    expect(resolveType({ definition: {} })).toBe(UpdateAttributeDefinitionSuccess);
  });

  it('UpdateAttributeDefinitionPayload resolves to GqlValidationError when fields present', () => {
    const resolveType = resolveTypeFns['UpdateAttributeDefinitionPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  it('UpdateAttributeDefinitionPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['UpdateAttributeDefinitionPayload'];
    expect(resolveType({ entity: 'AttributeDefinition' })).toBe(GqlNotFoundError);
  });

  // ── DeleteAttributeDefinitionPayload ────────────────────────

  it('DeleteAttributeDefinitionPayload resolves to DeleteAttributeDefinitionSuccess when success present', () => {
    const resolveType = resolveTypeFns['DeleteAttributeDefinitionPayload'];
    expect(resolveType({ success: true })).toBe(DeleteAttributeDefinitionSuccess);
  });

  it('DeleteAttributeDefinitionPayload resolves to GqlValidationError when fields present', () => {
    const resolveType = resolveTypeFns['DeleteAttributeDefinitionPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  it('DeleteAttributeDefinitionPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['DeleteAttributeDefinitionPayload'];
    expect(resolveType({ entity: 'AttributeDefinition' })).toBe(GqlNotFoundError);
  });

  // ── CreateAttributeOptionPayload ────────────────────────────

  it('CreateAttributeOptionPayload resolves to CreateAttributeOptionSuccess when option present', () => {
    const resolveType = resolveTypeFns['CreateAttributeOptionPayload'];
    expect(resolveType({ option: {} })).toBe(CreateAttributeOptionSuccess);
  });

  it('CreateAttributeOptionPayload resolves to GqlValidationError when fields present', () => {
    const resolveType = resolveTypeFns['CreateAttributeOptionPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  it('CreateAttributeOptionPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['CreateAttributeOptionPayload'];
    expect(resolveType({ entity: 'AttributeOption' })).toBe(GqlNotFoundError);
  });

  // ── UpdateAttributeOptionPayload ────────────────────────────

  it('UpdateAttributeOptionPayload resolves to UpdateAttributeOptionSuccess when option present', () => {
    const resolveType = resolveTypeFns['UpdateAttributeOptionPayload'];
    expect(resolveType({ option: {} })).toBe(UpdateAttributeOptionSuccess);
  });

  it('UpdateAttributeOptionPayload resolves to GqlValidationError when fields present', () => {
    const resolveType = resolveTypeFns['UpdateAttributeOptionPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  it('UpdateAttributeOptionPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['UpdateAttributeOptionPayload'];
    expect(resolveType({ entity: 'AttributeOption' })).toBe(GqlNotFoundError);
  });

  // ── DeleteAttributeOptionPayload ────────────────────────────

  it('DeleteAttributeOptionPayload resolves to DeleteAttributeOptionSuccess when success present', () => {
    const resolveType = resolveTypeFns['DeleteAttributeOptionPayload'];
    expect(resolveType({ success: true })).toBe(DeleteAttributeOptionSuccess);
  });

  it('DeleteAttributeOptionPayload resolves to GqlValidationError when fields present', () => {
    const resolveType = resolveTypeFns['DeleteAttributeOptionPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  it('DeleteAttributeOptionPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['DeleteAttributeOptionPayload'];
    expect(resolveType({ entity: 'AttributeOption' })).toBe(GqlNotFoundError);
  });
});
