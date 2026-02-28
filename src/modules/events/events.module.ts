import { Module } from '@nestjs/common';
import { QueueModule } from '../../common/queue/index.js';
import { CryptoModule } from '../../common/crypto/index.js';
import { EventOutboxService } from './services/event-outbox.service.js';
import { EventLogService } from './services/event-log.service.js';
import { WebhookSubscriptionService } from './services/webhook-subscription.service.js';
import { WebhookDeliveryService } from './services/webhook-delivery.service.js';
import { OutboxProcessor } from './services/outbox.processor.js';
import { WebhookDeliveryProcessor } from './services/webhook-delivery.processor.js';
import { WebhooksResolver } from './resolvers/webhooks.resolver.js';
import { EventLogsResolver } from './resolvers/event-logs.resolver.js';

@Module({
  imports: [QueueModule, CryptoModule],
  providers: [
    EventOutboxService,
    EventLogService,
    WebhookSubscriptionService,
    WebhookDeliveryService,
    OutboxProcessor,
    WebhookDeliveryProcessor,
    WebhooksResolver,
    EventLogsResolver,
  ],
  exports: [EventOutboxService],
})
export class EventsModule {}
