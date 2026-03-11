import { LazyMetadataStorage } from '@nestjs/graphql/dist/schema-builder/storages/lazy-metadata.storage';
import { TypeMetadataStorage } from '@nestjs/graphql/dist/schema-builder/storages/type-metadata.storage';
import { ProductModel, ProductAttributeValueModel } from './product.model';
import { ProductVariantModel, VariantAttributeValueModel } from './product-variant.model';
import { CategoryModel } from './category.model';
import { CollectionModel } from './collection.model';
import { CollectionEdge, CollectionConnection } from './collection-connection.model';
import { MediaAssetModel } from './media-asset.model';
import { OptionDefinitionModel } from './option-definition.model';
import { OptionValueModel } from './option-value.model';
import { PriceRangeModel } from './price-range.model';
import { DimensionsModel } from './dimensions.model';
import { VariantPriceModel } from '../../pricing/models/pricing-payloads.model';
import { ProductConnection } from './product-connection.model';
import { ProductEdge } from './product-edge.model';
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

const MODEL_TYPES: Function[] = [
  ProductModel,
  ProductAttributeValueModel,
  ProductVariantModel,
  VariantAttributeValueModel,
  CategoryModel,
  CollectionModel,
  CollectionEdge,
  CollectionConnection,
  MediaAssetModel,
  OptionDefinitionModel,
  OptionValueModel,
  PriceRangeModel,
  DimensionsModel,
  VariantPriceModel,
  ProductConnection,
  ProductEdge,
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
];

describe('Catalog models', () => {
  it('should instantiate all model classes', () => {
    for (const ModelClass of MODEL_TYPES) {
      expect(new ModelClass()).toBeDefined();
    }
  });

  it('should resolve all @Field type factory functions', () => {
    // Load lazy metadata: triggers applyMetadataFn for each @Field decorator,
    // which stores typeFn wrappers in TypeMetadataStorage.
    LazyMetadataStorage.load(MODEL_TYPES);

    // Access internal metadata collection to call each field's typeFn,
    // triggering the () => Type factory callbacks (e.g., () => String, () => ID).
    const storage = TypeMetadataStorage as unknown as {
      metadataByTargetCollection: {
        get(target: Function): {
          fields: { getAll(): Array<{ typeFn?: () => unknown }> };
        };
      };
    };

    for (const type of MODEL_TYPES) {
      const targetMeta = storage.metadataByTargetCollection.get(type);
      const fields = targetMeta.fields.getAll();
      for (const field of fields) {
        if (field.typeFn) {
          expect(() => field.typeFn!()).not.toThrow();
        }
      }
    }
  });
});
