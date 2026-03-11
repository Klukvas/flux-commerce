import { Injectable, Inject } from '@nestjs/common';
import { CarrierError } from '../../../common/errors/carrier.error.js';
import {
  CARRIER_PROVIDER_ADAPTERS,
  type CarrierProviderAdapter,
  type CarrierProviderRegistry,
} from './carrier-provider.interface.js';

@Injectable()
export class CarrierRegistry implements CarrierProviderRegistry {
  private readonly adapters: ReadonlyMap<string, CarrierProviderAdapter>;

  constructor(
    @Inject(CARRIER_PROVIDER_ADAPTERS)
    adapters: CarrierProviderAdapter[],
  ) {
    const map = new Map<string, CarrierProviderAdapter>();
    for (const adapter of adapters) {
      if (map.has(adapter.carrierName)) {
        throw new Error(`Duplicate carrier registered: ${adapter.carrierName}`);
      }
      map.set(adapter.carrierName, adapter);
    }
    this.adapters = map;
  }

  get(carrierName: string): CarrierProviderAdapter {
    const adapter = this.adapters.get(carrierName);
    if (!adapter) {
      throw new CarrierError(`Unknown carrier: ${carrierName}`);
    }
    return adapter;
  }

  has(carrierName: string): boolean {
    return this.adapters.has(carrierName);
  }
}
