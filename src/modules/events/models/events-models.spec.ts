import { LazyMetadataStorage } from '@nestjs/graphql/dist/schema-builder/storages/lazy-metadata.storage';
import { TypeMetadataStorage } from '@nestjs/graphql/dist/schema-builder/storages/type-metadata.storage';
import { EventLogModel, EventLogEdge, EventLogConnection } from './event-log.model';
import { EventOutboxModel } from './event-outbox.model';
import { WebhookSubscriptionModel } from './webhook-subscription.model';
import { WebhookDeliveryModel } from './webhook-delivery.model';
import {
  WebhookSubscriptionSuccess,
  RotateSecretSuccess,
  DeleteWebhookSuccess,
} from './events-payloads.model';

const MODEL_TYPES: Function[] = [
  EventLogModel,
  EventLogEdge,
  EventLogConnection,
  EventOutboxModel,
  WebhookSubscriptionModel,
  WebhookDeliveryModel,
  WebhookSubscriptionSuccess,
  RotateSecretSuccess,
  DeleteWebhookSuccess,
];

describe('Events models', () => {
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
