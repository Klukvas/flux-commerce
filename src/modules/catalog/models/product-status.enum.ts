import { registerEnumType } from '@nestjs/graphql';

export enum ProductStatusGql {
  DRAFT = 'DRAFT',
  ACTIVE = 'ACTIVE',
  ARCHIVED = 'ARCHIVED',
}

registerEnumType(ProductStatusGql, {
  name: 'ProductStatus',
  description: 'Product lifecycle status',
});
