import { Module } from '@nestjs/common';
import { ShippingZonesService } from './services/shipping-zones.service.js';
import { ShippingMethodsService } from './services/shipping-methods.service.js';
import { ShippingRatesService } from './services/shipping-rates.service.js';
import { FulfillmentsService } from './services/fulfillments.service.js';
import { ShippingResolver } from './resolvers/shipping.resolver.js';
import { NovaPoshtaAdapter } from './adapters/nova-poshta.adapter.js';
import { CarrierRegistry } from './adapters/carrier-registry.js';
import {
  CARRIER_PROVIDER_ADAPTERS,
  CARRIER_PROVIDER_REGISTRY,
} from './adapters/carrier-provider.interface.js';

@Module({
  providers: [
    ShippingZonesService,
    ShippingMethodsService,
    ShippingRatesService,
    FulfillmentsService,
    ShippingResolver,
    NovaPoshtaAdapter,
    {
      provide: CARRIER_PROVIDER_ADAPTERS,
      useFactory: (np: NovaPoshtaAdapter) => [np],
      inject: [NovaPoshtaAdapter],
    },
    { provide: CARRIER_PROVIDER_REGISTRY, useClass: CarrierRegistry },
  ],
  exports: [ShippingRatesService, FulfillmentsService],
})
export class ShippingModule {}
