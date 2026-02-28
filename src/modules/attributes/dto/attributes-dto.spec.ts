import { LazyMetadataStorage } from '@nestjs/graphql/dist/schema-builder/storages/lazy-metadata.storage';
import { TypeMetadataStorage } from '@nestjs/graphql/dist/schema-builder/storages/type-metadata.storage';
import { CreateAttributeDefinitionInput } from './create-attribute-definition.input';
import { CreateAttributeOptionInput } from './create-attribute-option.input';
import { UpdateAttributeDefinitionInput } from './update-attribute-definition.input';
import { UpdateAttributeOptionInput } from './update-attribute-option.input';

const INPUT_TYPES: Function[] = [
  CreateAttributeDefinitionInput,
  CreateAttributeOptionInput,
  UpdateAttributeDefinitionInput,
  UpdateAttributeOptionInput,
];

describe('Attributes DTO classes', () => {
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
