import { Module } from '@nestjs/common';
import { EventsModule } from '../events/index.js';
import { PAYMENT_PROVIDER_ADAPTER } from './adapters/payment-provider.interface.js';
import { StripeAdapter } from './adapters/stripe.adapter.js';
import { PaymentsService } from './services/payments.service.js';
import { IdempotencyService } from './services/idempotency.service.js';
import { WebhookProcessorService } from './services/webhook-processor.service.js';
import { StripeWebhookController } from './controllers/stripe-webhook.controller.js';
import { PaymentsResolver } from './resolvers/payments.resolver.js';

@Module({
  imports: [EventsModule],
  controllers: [StripeWebhookController],
  providers: [
    { provide: PAYMENT_PROVIDER_ADAPTER, useClass: StripeAdapter },
    PaymentsService,
    IdempotencyService,
    WebhookProcessorService,
    PaymentsResolver,
  ],
  exports: [PaymentsService, IdempotencyService],
})
export class PaymentsModule {}
