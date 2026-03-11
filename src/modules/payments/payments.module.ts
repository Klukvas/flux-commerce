import { Module } from '@nestjs/common';
import { EventsModule } from '../events/index.js';
import {
  PAYMENT_PROVIDER_ADAPTERS,
  PAYMENT_PROVIDER_REGISTRY,
} from './adapters/payment-provider.interface.js';
import { StripeAdapter } from './adapters/stripe.adapter.js';
import { MonobankAdapter } from './adapters/monobank.adapter.js';
import { ProviderRegistry } from './adapters/provider-registry.js';
import { PaymentsService } from './services/payments.service.js';
import { IdempotencyService } from './services/idempotency.service.js';
import { WebhookProcessorService } from './services/webhook-processor.service.js';
import { StripeWebhookController } from './controllers/stripe-webhook.controller.js';
import { MonobankWebhookController } from './controllers/monobank-webhook.controller.js';
import { PaymentsResolver } from './resolvers/payments.resolver.js';

@Module({
  imports: [EventsModule],
  controllers: [StripeWebhookController, MonobankWebhookController],
  providers: [
    StripeAdapter,
    MonobankAdapter,
    {
      provide: PAYMENT_PROVIDER_ADAPTERS,
      useFactory: (stripe: StripeAdapter, mono: MonobankAdapter) => [stripe, mono],
      inject: [StripeAdapter, MonobankAdapter],
    },
    { provide: PAYMENT_PROVIDER_REGISTRY, useClass: ProviderRegistry },
    PaymentsService,
    IdempotencyService,
    WebhookProcessorService,
    PaymentsResolver,
  ],
  exports: [PaymentsService, IdempotencyService],
})
export class PaymentsModule {}
