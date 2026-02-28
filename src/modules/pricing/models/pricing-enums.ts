import { registerEnumType } from '@nestjs/graphql';

export enum DiscountTypeGql {
  PERCENTAGE = 'PERCENTAGE',
  FIXED_AMOUNT = 'FIXED_AMOUNT',
  FREE_SHIPPING = 'FREE_SHIPPING',
}

registerEnumType(DiscountTypeGql, {
  name: 'DiscountType',
  description: 'Type of discount applied',
});

export enum DiscountScopeGql {
  ORDER = 'ORDER',
  PRODUCT = 'PRODUCT',
  SHIPPING = 'SHIPPING',
}

registerEnumType(DiscountScopeGql, {
  name: 'DiscountScope',
  description: 'Scope to which the discount applies',
});
