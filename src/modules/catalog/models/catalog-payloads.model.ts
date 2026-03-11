import { ObjectType, Field, createUnionType } from '@nestjs/graphql';
import {
  GqlValidationError,
  GqlNotFoundError,
} from '../../../common/graphql/shared-payloads.model.js';
import { ProductModel } from './product.model.js';
import { ProductVariantModel } from './product-variant.model.js';
import { CategoryModel } from './category.model.js';
import { CollectionModel } from './collection.model.js';
import { MediaAssetModel } from './media-asset.model.js';
import { BundleModel } from './bundle.model.js';

// ── Product Payloads ───────────────────────────────────────

@ObjectType()
export class CreateProductSuccess {
  @Field(() => ProductModel)
  product!: ProductModel;
}

@ObjectType()
export class UpdateProductSuccess {
  @Field(() => ProductModel)
  product!: ProductModel;
}

@ObjectType()
export class PublishProductSuccess {
  @Field(() => ProductModel)
  product!: ProductModel;
}

@ObjectType()
export class ArchiveProductSuccess {
  @Field(() => ProductModel)
  product!: ProductModel;
}

@ObjectType()
export class DeleteProductSuccess {
  @Field(() => Boolean)
  success!: boolean;
}

export const CreateProductPayload = createUnionType({
  name: 'CreateProductPayload',
  types: () => [CreateProductSuccess, GqlValidationError] as const,
  resolveType(value: { product?: unknown; fields?: unknown[] }) {
    if ('product' in value) return CreateProductSuccess;
    return GqlValidationError;
  },
});

export const UpdateProductPayload = createUnionType({
  name: 'UpdateProductPayload',
  types: () => [UpdateProductSuccess, GqlValidationError, GqlNotFoundError] as const,
  resolveType(value: { product?: unknown; fields?: unknown[]; entity?: string }) {
    if ('product' in value) return UpdateProductSuccess;
    if ('fields' in value) return GqlValidationError;
    return GqlNotFoundError;
  },
});

export const PublishProductPayload = createUnionType({
  name: 'PublishProductPayload',
  types: () => [PublishProductSuccess, GqlValidationError, GqlNotFoundError] as const,
  resolveType(value: { product?: unknown; fields?: unknown[]; entity?: string }) {
    if ('product' in value) return PublishProductSuccess;
    if ('fields' in value) return GqlValidationError;
    return GqlNotFoundError;
  },
});

export const ArchiveProductPayload = createUnionType({
  name: 'ArchiveProductPayload',
  types: () => [ArchiveProductSuccess, GqlValidationError, GqlNotFoundError] as const,
  resolveType(value: { product?: unknown; fields?: unknown[]; entity?: string }) {
    if ('product' in value) return ArchiveProductSuccess;
    if ('fields' in value) return GqlValidationError;
    return GqlNotFoundError;
  },
});

export const DeleteProductPayload = createUnionType({
  name: 'DeleteProductPayload',
  types: () => [DeleteProductSuccess, GqlNotFoundError] as const,
  resolveType(value: { success?: boolean; entity?: string }) {
    if ('success' in value) return DeleteProductSuccess;
    return GqlNotFoundError;
  },
});

// ── Variant Payloads ───────────────────────────────────────

@ObjectType()
export class CreateVariantSuccess {
  @Field(() => ProductVariantModel)
  variant!: ProductVariantModel;
}

@ObjectType()
export class UpdateVariantSuccess {
  @Field(() => ProductVariantModel)
  variant!: ProductVariantModel;
}

@ObjectType()
export class DeleteVariantSuccess {
  @Field(() => Boolean)
  success!: boolean;
}

export const CreateVariantPayload = createUnionType({
  name: 'CreateVariantPayload',
  types: () => [CreateVariantSuccess, GqlValidationError, GqlNotFoundError] as const,
  resolveType(value: { variant?: unknown; fields?: unknown[]; entity?: string }) {
    if ('variant' in value) return CreateVariantSuccess;
    if ('fields' in value) return GqlValidationError;
    return GqlNotFoundError;
  },
});

export const UpdateVariantPayload = createUnionType({
  name: 'UpdateVariantPayload',
  types: () => [UpdateVariantSuccess, GqlValidationError, GqlNotFoundError] as const,
  resolveType(value: { variant?: unknown; fields?: unknown[]; entity?: string }) {
    if ('variant' in value) return UpdateVariantSuccess;
    if ('fields' in value) return GqlValidationError;
    return GqlNotFoundError;
  },
});

export const DeleteVariantPayload = createUnionType({
  name: 'DeleteVariantPayload',
  types: () => [DeleteVariantSuccess, GqlNotFoundError] as const,
  resolveType(value: { success?: boolean; entity?: string }) {
    if ('success' in value) return DeleteVariantSuccess;
    return GqlNotFoundError;
  },
});

// ── Category Payloads ──────────────────────────────────────

@ObjectType()
export class CreateCategorySuccess {
  @Field(() => CategoryModel)
  category!: CategoryModel;
}

@ObjectType()
export class UpdateCategorySuccess {
  @Field(() => CategoryModel)
  category!: CategoryModel;
}

@ObjectType()
export class DeleteCategorySuccess {
  @Field(() => Boolean)
  success!: boolean;
}

export const CreateCategoryPayload = createUnionType({
  name: 'CreateCategoryPayload',
  types: () => [CreateCategorySuccess, GqlValidationError] as const,
  resolveType(value: { category?: unknown; fields?: unknown[] }) {
    if ('category' in value) return CreateCategorySuccess;
    return GqlValidationError;
  },
});

export const UpdateCategoryPayload = createUnionType({
  name: 'UpdateCategoryPayload',
  types: () => [UpdateCategorySuccess, GqlValidationError, GqlNotFoundError] as const,
  resolveType(value: { category?: unknown; fields?: unknown[]; entity?: string }) {
    if ('category' in value) return UpdateCategorySuccess;
    if ('fields' in value) return GqlValidationError;
    return GqlNotFoundError;
  },
});

export const DeleteCategoryPayload = createUnionType({
  name: 'DeleteCategoryPayload',
  types: () => [DeleteCategorySuccess, GqlValidationError, GqlNotFoundError] as const,
  resolveType(value: { success?: boolean; fields?: unknown[]; entity?: string }) {
    if ('success' in value) return DeleteCategorySuccess;
    if ('fields' in value) return GqlValidationError;
    return GqlNotFoundError;
  },
});

// ── Collection Payloads ────────────────────────────────────

@ObjectType()
export class CreateCollectionSuccess {
  @Field(() => CollectionModel)
  collection!: CollectionModel;
}

@ObjectType()
export class UpdateCollectionSuccess {
  @Field(() => CollectionModel)
  collection!: CollectionModel;
}

@ObjectType()
export class DeleteCollectionSuccess {
  @Field(() => Boolean)
  success!: boolean;
}

export const CreateCollectionPayload = createUnionType({
  name: 'CreateCollectionPayload',
  types: () => [CreateCollectionSuccess, GqlValidationError] as const,
  resolveType(value: { collection?: unknown; fields?: unknown[] }) {
    if ('collection' in value) return CreateCollectionSuccess;
    return GqlValidationError;
  },
});

export const UpdateCollectionPayload = createUnionType({
  name: 'UpdateCollectionPayload',
  types: () => [UpdateCollectionSuccess, GqlValidationError, GqlNotFoundError] as const,
  resolveType(value: { collection?: unknown; fields?: unknown[]; entity?: string }) {
    if ('collection' in value) return UpdateCollectionSuccess;
    if ('fields' in value) return GqlValidationError;
    return GqlNotFoundError;
  },
});

export const DeleteCollectionPayload = createUnionType({
  name: 'DeleteCollectionPayload',
  types: () => [DeleteCollectionSuccess, GqlNotFoundError] as const,
  resolveType(value: { success?: boolean; entity?: string }) {
    if ('success' in value) return DeleteCollectionSuccess;
    return GqlNotFoundError;
  },
});

// ── Collection Product Payloads ────────────────────────────

@ObjectType()
export class AddProductToCollectionSuccess {
  @Field(() => Boolean)
  success!: boolean;
}

export const AddProductToCollectionPayload = createUnionType({
  name: 'AddProductToCollectionPayload',
  types: () => [AddProductToCollectionSuccess, GqlNotFoundError] as const,
  resolveType(value: { success?: boolean; entity?: string }) {
    if ('success' in value) return AddProductToCollectionSuccess;
    return GqlNotFoundError;
  },
});

@ObjectType()
export class RemoveProductFromCollectionSuccess {
  @Field(() => Boolean)
  success!: boolean;
}

export const RemoveProductFromCollectionPayload = createUnionType({
  name: 'RemoveProductFromCollectionPayload',
  types: () => [RemoveProductFromCollectionSuccess, GqlNotFoundError] as const,
  resolveType(value: { success?: boolean; entity?: string }) {
    if ('success' in value) return RemoveProductFromCollectionSuccess;
    return GqlNotFoundError;
  },
});

// ── Media Payloads ─────────────────────────────────────────

@ObjectType()
export class UpdateMediaSuccess {
  @Field(() => MediaAssetModel)
  mediaAsset!: MediaAssetModel;
}

export const UpdateMediaPayload = createUnionType({
  name: 'UpdateMediaPayload',
  types: () => [UpdateMediaSuccess, GqlNotFoundError] as const,
  resolveType(value: { mediaAsset?: unknown; entity?: string }) {
    if ('mediaAsset' in value) return UpdateMediaSuccess;
    return GqlNotFoundError;
  },
});

@ObjectType()
export class RequestMediaUploadSuccess {
  @Field(() => MediaAssetModel)
  mediaAsset!: MediaAssetModel;

  @Field(() => String)
  uploadUrl!: string;
}

@ObjectType()
export class ConfirmMediaUploadSuccess {
  @Field(() => MediaAssetModel)
  mediaAsset!: MediaAssetModel;
}

@ObjectType()
export class DeleteMediaSuccess {
  @Field(() => Boolean)
  success!: boolean;
}

export const RequestMediaUploadPayload = createUnionType({
  name: 'RequestMediaUploadPayload',
  types: () => [RequestMediaUploadSuccess, GqlValidationError] as const,
  resolveType(value: { mediaAsset?: unknown; fields?: unknown[] }) {
    if ('mediaAsset' in value) return RequestMediaUploadSuccess;
    return GqlValidationError;
  },
});

export const ConfirmMediaUploadPayload = createUnionType({
  name: 'ConfirmMediaUploadPayload',
  types: () => [ConfirmMediaUploadSuccess, GqlNotFoundError] as const,
  resolveType(value: { mediaAsset?: unknown; entity?: string }) {
    if ('mediaAsset' in value) return ConfirmMediaUploadSuccess;
    return GqlNotFoundError;
  },
});

export const DeleteMediaPayload = createUnionType({
  name: 'DeleteMediaPayload',
  types: () => [DeleteMediaSuccess, GqlNotFoundError] as const,
  resolveType(value: { success?: boolean; entity?: string }) {
    if ('success' in value) return DeleteMediaSuccess;
    return GqlNotFoundError;
  },
});

// ── Bundle Payloads ──────────────────────────────────────────

@ObjectType()
export class CreateBundleSuccess {
  @Field(() => BundleModel)
  bundle!: BundleModel;
}

@ObjectType()
export class UpdateBundleSuccess {
  @Field(() => BundleModel)
  bundle!: BundleModel;
}

@ObjectType()
export class DeleteBundleSuccess {
  @Field(() => Boolean)
  success!: boolean;
}

export const CreateBundlePayload = createUnionType({
  name: 'CreateBundlePayload',
  types: () => [CreateBundleSuccess, GqlValidationError] as const,
  resolveType(value: { bundle?: unknown; fields?: unknown[] }) {
    if ('bundle' in value) return CreateBundleSuccess;
    return GqlValidationError;
  },
});

export const UpdateBundlePayload = createUnionType({
  name: 'UpdateBundlePayload',
  types: () => [UpdateBundleSuccess, GqlValidationError, GqlNotFoundError] as const,
  resolveType(value: { bundle?: unknown; fields?: unknown[]; entity?: string }) {
    if ('bundle' in value) return UpdateBundleSuccess;
    if ('fields' in value) return GqlValidationError;
    return GqlNotFoundError;
  },
});

export const DeleteBundlePayload = createUnionType({
  name: 'DeleteBundlePayload',
  types: () => [DeleteBundleSuccess, GqlNotFoundError] as const,
  resolveType(value: { success?: boolean; entity?: string }) {
    if ('success' in value) return DeleteBundleSuccess;
    return GqlNotFoundError;
  },
});
