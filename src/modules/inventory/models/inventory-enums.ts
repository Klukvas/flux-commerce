import { registerEnumType } from '@nestjs/graphql';

export enum InventoryMovementTypeGql {
  RECEIPT = 'RECEIPT',
  SALE = 'SALE',
  RETURN = 'RETURN',
  ADJUSTMENT = 'ADJUSTMENT',
  TRANSFER = 'TRANSFER',
}

registerEnumType(InventoryMovementTypeGql, {
  name: 'InventoryMovementType',
  description: 'Type of inventory movement',
});

export enum ReservationStatusGql {
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  RELEASED = 'RELEASED',
  EXPIRED = 'EXPIRED',
}

registerEnumType(ReservationStatusGql, {
  name: 'ReservationStatus',
  description: 'Status of an inventory reservation',
});
