import { Module } from '@nestjs/common';
import { EventsModule } from '../events/index.js';
import { PaymentsModule } from '../payments/payments.module.js';
import { InventoryModule } from '../inventory/inventory.module.js';
import { ReturnsService } from './services/returns.service.js';
import { ReturnInspectionService } from './services/return-inspection.service.js';
import { ReturnsResolver } from './resolvers/returns.resolver.js';

@Module({
  imports: [EventsModule, PaymentsModule, InventoryModule],
  providers: [ReturnsService, ReturnInspectionService, ReturnsResolver],
  exports: [ReturnsService],
})
export class ReturnsModule {}
