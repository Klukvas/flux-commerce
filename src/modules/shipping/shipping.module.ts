import { Module } from '@nestjs/common';
import { ShippingZonesService } from './services/shipping-zones.service.js';
import { ShippingMethodsService } from './services/shipping-methods.service.js';
import { ShippingRatesService } from './services/shipping-rates.service.js';
import { FulfillmentsService } from './services/fulfillments.service.js';
import { ShippingResolver } from './resolvers/shipping.resolver.js';

@Module({
  providers: [
    ShippingZonesService,
    ShippingMethodsService,
    ShippingRatesService,
    FulfillmentsService,
    ShippingResolver,
  ],
  exports: [ShippingRatesService, FulfillmentsService],
})
export class ShippingModule {}
