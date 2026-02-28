import { LazyMetadataStorage } from '@nestjs/graphql/dist/schema-builder/storages/lazy-metadata.storage';
import { TypeMetadataStorage } from '@nestjs/graphql/dist/schema-builder/storages/type-metadata.storage';
import { WarehouseModel } from './warehouse.model';
import { StockLevelModel } from './stock-level.model';
import { InventoryItemModel } from './inventory-item.model';
import { InventoryReservationModel } from './inventory-reservation.model';
import { InventoryMovementModel } from './inventory-movement.model';
import {
  CreateWarehouseSuccess,
  UpdateWarehouseSuccess,
  AdjustStockSuccess,
  ReserveStockSuccess,
  ReleaseReservationSuccess,
} from './inventory-payloads.model';

const MODEL_TYPES: Function[] = [
  WarehouseModel,
  StockLevelModel,
  InventoryItemModel,
  InventoryReservationModel,
  InventoryMovementModel,
  CreateWarehouseSuccess,
  UpdateWarehouseSuccess,
  AdjustStockSuccess,
  ReserveStockSuccess,
  ReleaseReservationSuccess,
];

describe('Inventory models', () => {
  it('should instantiate all model classes', () => {
    for (const ModelClass of MODEL_TYPES) {
      expect(new ModelClass()).toBeDefined();
    }
  });

  it('should resolve all @Field type factory functions', () => {
    LazyMetadataStorage.load(MODEL_TYPES);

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
