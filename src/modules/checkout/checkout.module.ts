import { Module } from '@nestjs/common';
import { CartModule } from '../cart/index.js';
import { InventoryModule } from '../inventory/index.js';
import { PricingModule } from '../pricing/index.js';
import { ShippingModule } from '../shipping/index.js';
import { PaymentsModule } from '../payments/index.js';
import { OrdersModule } from '../orders/index.js';
import { QueueModule } from '../../common/queue/index.js';
import { CheckoutService } from './services/checkout.service.js';
import { CheckoutCleanupProcessor } from './services/checkout-cleanup.processor.js';
import { CheckoutResolver } from './resolvers/checkout.resolver.js';

@Module({
  imports: [
    CartModule,
    InventoryModule,
    PricingModule,
    ShippingModule,
    PaymentsModule,
    OrdersModule,
    QueueModule,
  ],
  providers: [CheckoutService, CheckoutCleanupProcessor, CheckoutResolver],
  exports: [CheckoutService],
})
export class CheckoutModule {}
