import { registerEnumType } from '@nestjs/graphql';

export enum ProductSortFieldGql {
  NAME = 'NAME',
  PRICE = 'PRICE',
  CREATED_AT = 'CREATED_AT',
  POSITION = 'POSITION',
}

registerEnumType(ProductSortFieldGql, {
  name: 'ProductSortField',
  description: 'Fields available for sorting products',
});
