import { Module } from '@nestjs/common';
import { OrdersService } from './services/orders.service.js';
import { OrderNumberService } from './services/order-number.service.js';
import { OrdersResolver } from './resolvers/orders.resolver.js';

@Module({
  providers: [OrdersService, OrderNumberService, OrdersResolver],
  exports: [OrdersService],
})
export class OrdersModule {}
