jest.mock('@nestjs/graphql', () => {
  const actual = jest.requireActual('@nestjs/graphql');
  if (!(globalThis as Record<string, unknown>).__search_resolveTypeFns) {
    (globalThis as Record<string, unknown>).__search_resolveTypeFns = {};
  }
  return {
    ...actual,
    createUnionType: (config: {
      name: string;
      resolveType: (value: Record<string, unknown>) => unknown;
      types: () => unknown[];
    }) => {
      const fns = (globalThis as Record<string, unknown>).__search_resolveTypeFns as Record<
        string,
        (value: Record<string, unknown>) => unknown
      >;
      fns[config.name] = config.resolveType;
      return Symbol(config.name);
    },
  };
});

const resolveTypeFns = (() => {
  if (!(globalThis as Record<string, unknown>).__search_resolveTypeFns) {
    (globalThis as Record<string, unknown>).__search_resolveTypeFns = {};
  }
  return (globalThis as Record<string, unknown>).__search_resolveTypeFns as Record<
    string,
    (value: Record<string, unknown>) => unknown
  >;
})();

import './search-payloads.model';
import { SearchProductsSuccess, ReindexProductsSuccess } from './search-payloads.model';
import { GqlValidationError } from '../../../common/graphql/shared-payloads.model';

describe('Success classes', () => {
  it('should instantiate all success types', () => {
    expect(new SearchProductsSuccess()).toBeDefined();
    expect(new ReindexProductsSuccess()).toBeDefined();
  });
});

describe('resolveType functions', () => {
  // ── SearchProductsPayload ───────────────────────────────────

  it('SearchProductsPayload resolves to SearchProductsSuccess when result present', () => {
    const resolveType = resolveTypeFns['SearchProductsPayload'];
    expect(resolveType({ result: {} })).toBe(SearchProductsSuccess);
  });

  it('SearchProductsPayload resolves to GqlValidationError when no result', () => {
    const resolveType = resolveTypeFns['SearchProductsPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  // ── ReindexProductsPayload ──────────────────────────────────

  it('ReindexProductsPayload resolves to ReindexProductsSuccess when jobId present', () => {
    const resolveType = resolveTypeFns['ReindexProductsPayload'];
    expect(resolveType({ jobId: 'job-1' })).toBe(ReindexProductsSuccess);
  });

  it('ReindexProductsPayload resolves to GqlValidationError when no jobId', () => {
    const resolveType = resolveTypeFns['ReindexProductsPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });
});
