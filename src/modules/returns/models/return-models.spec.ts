import { LazyMetadataStorage } from '@nestjs/graphql/dist/schema-builder/storages/lazy-metadata.storage';
import { TypeMetadataStorage } from '@nestjs/graphql/dist/schema-builder/storages/type-metadata.storage';
import { ReturnRequestModel } from './return-request.model';
import { ReturnItemModel } from './return-item.model';
import { ReturnShipmentModel } from './return-shipment.model';
import { RestockModel } from './restock.model';
import { ExchangeModel } from './exchange.model';
import { ReturnRequestEdge, ReturnRequestConnection } from './return-connection.model';
import {
  CreateReturnRequestSuccess,
  ApproveReturnSuccess,
  RejectReturnSuccess,
  RecordReturnShipmentSuccess,
  ReceiveReturnSuccess,
  CompleteInspectionSuccess,
  CancelReturnSuccess,
} from './return-payloads.model';

const MODEL_TYPES: Function[] = [
  ReturnRequestModel,
  ReturnItemModel,
  ReturnShipmentModel,
  RestockModel,
  ExchangeModel,
  ReturnRequestEdge,
  ReturnRequestConnection,
  CreateReturnRequestSuccess,
  ApproveReturnSuccess,
  RejectReturnSuccess,
  RecordReturnShipmentSuccess,
  ReceiveReturnSuccess,
  CompleteInspectionSuccess,
  CancelReturnSuccess,
];

describe('Return models', () => {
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
