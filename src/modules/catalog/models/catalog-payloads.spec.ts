// jest.mock is hoisted before ALL code in this file, including variable declarations.
// We initialize the storage object inside the mock factory so it is ready when
// catalog-payloads.model is imported and its createUnionType calls execute.
// After the import we read it back via globalThis to expose it to the test suites.
jest.mock('@nestjs/graphql', () => {
  const actual = jest.requireActual('@nestjs/graphql');
  // Initialise on first use inside the factory (runs at hoist time).
  if (!(globalThis as Record<string, unknown>).__catalogResolveTypeFns) {
    (globalThis as Record<string, unknown>).__catalogResolveTypeFns = {};
  }
  return {
    ...actual,
    createUnionType: (config: {
      name: string;
      resolveType: (value: Record<string, unknown>) => unknown;
      types: () => unknown[];
    }) => {
      const fns = (globalThis as Record<string, unknown>).__catalogResolveTypeFns as Record<
        string,
        (value: Record<string, unknown>) => unknown
      >;
      fns[config.name] = config.resolveType;
      return Symbol(config.name);
    },
  };
});

const resolveTypeFns = (() => {
  if (!(globalThis as Record<string, unknown>).__catalogResolveTypeFns) {
    (globalThis as Record<string, unknown>).__catalogResolveTypeFns = {};
  }
  return (globalThis as Record<string, unknown>).__catalogResolveTypeFns as Record<
    string,
    (value: Record<string, unknown>) => unknown
  >;
})();

import './catalog-payloads.model';
import {
  CreateProductSuccess,
  UpdateProductSuccess,
  PublishProductSuccess,
  ArchiveProductSuccess,
  DeleteProductSuccess,
  CreateVariantSuccess,
  UpdateVariantSuccess,
  DeleteVariantSuccess,
  CreateCategorySuccess,
  UpdateCategorySuccess,
  DeleteCategorySuccess,
  CreateCollectionSuccess,
  UpdateCollectionSuccess,
  DeleteCollectionSuccess,
  RequestMediaUploadSuccess,
  ConfirmMediaUploadSuccess,
  DeleteMediaSuccess,
} from './catalog-payloads.model';
import {
  GqlValidationError,
  GqlNotFoundError,
} from '../../../common/graphql/shared-payloads.model';

describe('Success classes', () => {
  it('should instantiate all success types', () => {
    expect(new CreateProductSuccess()).toBeDefined();
    expect(new UpdateProductSuccess()).toBeDefined();
    expect(new PublishProductSuccess()).toBeDefined();
    expect(new ArchiveProductSuccess()).toBeDefined();
    expect(new DeleteProductSuccess()).toBeDefined();
    expect(new CreateVariantSuccess()).toBeDefined();
    expect(new UpdateVariantSuccess()).toBeDefined();
    expect(new DeleteVariantSuccess()).toBeDefined();
    expect(new CreateCategorySuccess()).toBeDefined();
    expect(new UpdateCategorySuccess()).toBeDefined();
    expect(new DeleteCategorySuccess()).toBeDefined();
    expect(new CreateCollectionSuccess()).toBeDefined();
    expect(new UpdateCollectionSuccess()).toBeDefined();
    expect(new DeleteCollectionSuccess()).toBeDefined();
    expect(new RequestMediaUploadSuccess()).toBeDefined();
    expect(new ConfirmMediaUploadSuccess()).toBeDefined();
    expect(new DeleteMediaSuccess()).toBeDefined();
  });
});

describe('resolveType functions', () => {
  // ── Product Payloads ───────────────────────────────────────

  it('CreateProductPayload resolves to CreateProductSuccess when product present', () => {
    const resolveType = resolveTypeFns['CreateProductPayload'];
    expect(resolveType({ product: {} })).toBe(CreateProductSuccess);
  });

  it('CreateProductPayload resolves to GqlValidationError when no product', () => {
    const resolveType = resolveTypeFns['CreateProductPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  it('UpdateProductPayload resolves to UpdateProductSuccess when product present', () => {
    const resolveType = resolveTypeFns['UpdateProductPayload'];
    expect(resolveType({ product: {} })).toBe(UpdateProductSuccess);
  });

  it('UpdateProductPayload resolves to GqlValidationError when fields present', () => {
    const resolveType = resolveTypeFns['UpdateProductPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  it('UpdateProductPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['UpdateProductPayload'];
    expect(resolveType({ entity: 'Product' })).toBe(GqlNotFoundError);
  });

  it('PublishProductPayload resolves to PublishProductSuccess when product present', () => {
    const resolveType = resolveTypeFns['PublishProductPayload'];
    expect(resolveType({ product: {} })).toBe(PublishProductSuccess);
  });

  it('PublishProductPayload resolves to GqlValidationError when fields present', () => {
    const resolveType = resolveTypeFns['PublishProductPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  it('PublishProductPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['PublishProductPayload'];
    expect(resolveType({ entity: 'Product' })).toBe(GqlNotFoundError);
  });

  it('ArchiveProductPayload resolves to ArchiveProductSuccess when product present', () => {
    const resolveType = resolveTypeFns['ArchiveProductPayload'];
    expect(resolveType({ product: {} })).toBe(ArchiveProductSuccess);
  });

  it('ArchiveProductPayload resolves to GqlValidationError when fields present', () => {
    const resolveType = resolveTypeFns['ArchiveProductPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  it('ArchiveProductPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['ArchiveProductPayload'];
    expect(resolveType({ entity: 'Product' })).toBe(GqlNotFoundError);
  });

  it('DeleteProductPayload resolves to DeleteProductSuccess when success present', () => {
    const resolveType = resolveTypeFns['DeleteProductPayload'];
    expect(resolveType({ success: true })).toBe(DeleteProductSuccess);
  });

  it('DeleteProductPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['DeleteProductPayload'];
    expect(resolveType({ entity: 'Product' })).toBe(GqlNotFoundError);
  });

  // ── Variant Payloads ───────────────────────────────────────

  it('CreateVariantPayload resolves to CreateVariantSuccess when variant present', () => {
    const resolveType = resolveTypeFns['CreateVariantPayload'];
    expect(resolveType({ variant: {} })).toBe(CreateVariantSuccess);
  });

  it('CreateVariantPayload resolves to GqlValidationError when fields present', () => {
    const resolveType = resolveTypeFns['CreateVariantPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  it('CreateVariantPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['CreateVariantPayload'];
    expect(resolveType({ entity: 'Product' })).toBe(GqlNotFoundError);
  });

  it('UpdateVariantPayload resolves to UpdateVariantSuccess when variant present', () => {
    const resolveType = resolveTypeFns['UpdateVariantPayload'];
    expect(resolveType({ variant: {} })).toBe(UpdateVariantSuccess);
  });

  it('UpdateVariantPayload resolves to GqlValidationError when fields present', () => {
    const resolveType = resolveTypeFns['UpdateVariantPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  it('UpdateVariantPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['UpdateVariantPayload'];
    expect(resolveType({ entity: 'Variant' })).toBe(GqlNotFoundError);
  });

  it('DeleteVariantPayload resolves to DeleteVariantSuccess when success present', () => {
    const resolveType = resolveTypeFns['DeleteVariantPayload'];
    expect(resolveType({ success: true })).toBe(DeleteVariantSuccess);
  });

  it('DeleteVariantPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['DeleteVariantPayload'];
    expect(resolveType({ entity: 'Variant' })).toBe(GqlNotFoundError);
  });

  // ── Category Payloads ──────────────────────────────────────

  it('CreateCategoryPayload resolves to CreateCategorySuccess when category present', () => {
    const resolveType = resolveTypeFns['CreateCategoryPayload'];
    expect(resolveType({ category: {} })).toBe(CreateCategorySuccess);
  });

  it('CreateCategoryPayload resolves to GqlValidationError when no category', () => {
    const resolveType = resolveTypeFns['CreateCategoryPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  it('UpdateCategoryPayload resolves to UpdateCategorySuccess when category present', () => {
    const resolveType = resolveTypeFns['UpdateCategoryPayload'];
    expect(resolveType({ category: {} })).toBe(UpdateCategorySuccess);
  });

  it('UpdateCategoryPayload resolves to GqlValidationError when fields present', () => {
    const resolveType = resolveTypeFns['UpdateCategoryPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  it('UpdateCategoryPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['UpdateCategoryPayload'];
    expect(resolveType({ entity: 'Category' })).toBe(GqlNotFoundError);
  });

  it('DeleteCategoryPayload resolves to DeleteCategorySuccess when success present', () => {
    const resolveType = resolveTypeFns['DeleteCategoryPayload'];
    expect(resolveType({ success: true })).toBe(DeleteCategorySuccess);
  });

  it('DeleteCategoryPayload resolves to GqlValidationError when fields present', () => {
    const resolveType = resolveTypeFns['DeleteCategoryPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  it('DeleteCategoryPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['DeleteCategoryPayload'];
    expect(resolveType({ entity: 'Category' })).toBe(GqlNotFoundError);
  });

  // ── Collection Payloads ────────────────────────────────────

  it('CreateCollectionPayload resolves to CreateCollectionSuccess when collection present', () => {
    const resolveType = resolveTypeFns['CreateCollectionPayload'];
    expect(resolveType({ collection: {} })).toBe(CreateCollectionSuccess);
  });

  it('CreateCollectionPayload resolves to GqlValidationError when no collection', () => {
    const resolveType = resolveTypeFns['CreateCollectionPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  it('UpdateCollectionPayload resolves to UpdateCollectionSuccess when collection present', () => {
    const resolveType = resolveTypeFns['UpdateCollectionPayload'];
    expect(resolveType({ collection: {} })).toBe(UpdateCollectionSuccess);
  });

  it('UpdateCollectionPayload resolves to GqlValidationError when fields present', () => {
    const resolveType = resolveTypeFns['UpdateCollectionPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  it('UpdateCollectionPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['UpdateCollectionPayload'];
    expect(resolveType({ entity: 'Collection' })).toBe(GqlNotFoundError);
  });

  it('DeleteCollectionPayload resolves to DeleteCollectionSuccess when success present', () => {
    const resolveType = resolveTypeFns['DeleteCollectionPayload'];
    expect(resolveType({ success: true })).toBe(DeleteCollectionSuccess);
  });

  it('DeleteCollectionPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['DeleteCollectionPayload'];
    expect(resolveType({ entity: 'Collection' })).toBe(GqlNotFoundError);
  });

  // ── Media Payloads ─────────────────────────────────────────

  it('RequestMediaUploadPayload resolves to RequestMediaUploadSuccess when mediaAsset present', () => {
    const resolveType = resolveTypeFns['RequestMediaUploadPayload'];
    expect(resolveType({ mediaAsset: {} })).toBe(RequestMediaUploadSuccess);
  });

  it('RequestMediaUploadPayload resolves to GqlValidationError when no mediaAsset', () => {
    const resolveType = resolveTypeFns['RequestMediaUploadPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  it('ConfirmMediaUploadPayload resolves to ConfirmMediaUploadSuccess when mediaAsset present', () => {
    const resolveType = resolveTypeFns['ConfirmMediaUploadPayload'];
    expect(resolveType({ mediaAsset: {} })).toBe(ConfirmMediaUploadSuccess);
  });

  it('ConfirmMediaUploadPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['ConfirmMediaUploadPayload'];
    expect(resolveType({ entity: 'MediaAsset' })).toBe(GqlNotFoundError);
  });

  it('DeleteMediaPayload resolves to DeleteMediaSuccess when success present', () => {
    const resolveType = resolveTypeFns['DeleteMediaPayload'];
    expect(resolveType({ success: true })).toBe(DeleteMediaSuccess);
  });

  it('DeleteMediaPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['DeleteMediaPayload'];
    expect(resolveType({ entity: 'MediaAsset' })).toBe(GqlNotFoundError);
  });
});
