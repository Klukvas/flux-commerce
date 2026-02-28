import { LazyMetadataStorage } from '@nestjs/graphql/dist/schema-builder/storages/lazy-metadata.storage';
import { TypeMetadataStorage } from '@nestjs/graphql/dist/schema-builder/storages/type-metadata.storage';
import { CreateProductInput } from './create-product.input';
import { UpdateProductInput } from './update-product.input';
import { CreateCategoryInput } from './create-category.input';
import { UpdateCategoryInput } from './update-category.input';
import { CreateCollectionInput } from './create-collection.input';
import { UpdateCollectionInput } from './update-collection.input';
import { CreateVariantInput } from './create-variant.input';
import { UpdateVariantInput } from './update-variant.input';
import { RequestMediaUploadInput } from './upload-media.input';
import { AttributeFilterInput } from './attribute-filter.input';
import { AttributeValueInput } from './attribute-value.input';
import { DimensionsInput } from './dimensions.input';
import { PriceInput } from './price.input';
import { ProductFilterInput } from './product-filter.input';
import { ProductSortInput } from './product-sort.input';

const INPUT_TYPES = [
  CreateProductInput,
  UpdateProductInput,
  CreateCategoryInput,
  UpdateCategoryInput,
  CreateCollectionInput,
  UpdateCollectionInput,
  CreateVariantInput,
  UpdateVariantInput,
  RequestMediaUploadInput,
  AttributeFilterInput,
  AttributeValueInput,
  DimensionsInput,
  PriceInput,
  ProductFilterInput,
  ProductSortInput,
];

describe('Catalog DTO classes', () => {
  it('should instantiate all input types', () => {
    for (const InputClass of INPUT_TYPES) {
      expect(new InputClass()).toBeDefined();
    }
  });

  it('should resolve all @Field type factory functions', () => {
    LazyMetadataStorage.load(INPUT_TYPES);

    const storage = TypeMetadataStorage as unknown as {
      metadataByTargetCollection: {
        get(target: Function): {
          fields: { getAll(): Array<{ typeFn?: () => unknown }> };
        };
      };
    };

    for (const type of INPUT_TYPES) {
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
