import { registerEnumType } from '@nestjs/graphql';
import {
  EventOutboxStatus,
  WebhookDeliveryStatus,
} from '@prisma/client';

registerEnumType(EventOutboxStatus, { name: 'EventOutboxStatus' });
registerEnumType(WebhookDeliveryStatus, { name: 'WebhookDeliveryStatus' });

export { EventOutboxStatus, WebhookDeliveryStatus };
