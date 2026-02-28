import { Module } from '@nestjs/common';
import { QueueModule } from '../../common/queue/index.js';
import { EventsModule } from '../events/index.js';
import { WarehousesService } from './services/warehouses.service.js';
import { InventoryService } from './services/inventory.service.js';
import { ReservationCleanupProcessor } from './services/reservation-cleanup.processor.js';
import { InventoryResolver } from './resolvers/inventory.resolver.js';

@Module({
  imports: [QueueModule, EventsModule],
  providers: [WarehousesService, InventoryService, ReservationCleanupProcessor, InventoryResolver],
  exports: [InventoryService],
})
export class InventoryModule {}
