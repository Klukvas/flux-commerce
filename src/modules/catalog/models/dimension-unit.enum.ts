import { registerEnumType } from '@nestjs/graphql';

export enum DimensionUnitGql {
  CM = 'CM',
  IN = 'IN',
}

registerEnumType(DimensionUnitGql, {
  name: 'DimensionUnit',
  description: 'Unit of measurement for product dimensions',
});
