import { registerEnumType } from '@nestjs/graphql';

export enum CartStatusGql {
  ACTIVE = 'ACTIVE',
  MERGED = 'MERGED',
  CONVERTED = 'CONVERTED',
  EXPIRED = 'EXPIRED',
  ABANDONED = 'ABANDONED',
}

registerEnumType(CartStatusGql, {
  name: 'CartStatus',
  description: 'Cart lifecycle status',
});
