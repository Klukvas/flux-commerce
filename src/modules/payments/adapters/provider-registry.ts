import { Injectable, Inject } from '@nestjs/common';
import { PaymentError } from '../../../common/errors/payment.error.js';
import {
  PAYMENT_PROVIDER_ADAPTERS,
  type PaymentProviderAdapter,
  type PaymentProviderRegistry,
} from './payment-provider.interface.js';

@Injectable()
export class ProviderRegistry implements PaymentProviderRegistry {
  private readonly adapters: ReadonlyMap<string, PaymentProviderAdapter>;

  constructor(
    @Inject(PAYMENT_PROVIDER_ADAPTERS)
    adapters: PaymentProviderAdapter[],
  ) {
    const map = new Map<string, PaymentProviderAdapter>();
    for (const adapter of adapters) {
      if (map.has(adapter.providerName)) {
        throw new Error(`Duplicate payment provider registered: ${adapter.providerName}`);
      }
      map.set(adapter.providerName, adapter);
    }
    this.adapters = map;
  }

  get(providerName: string): PaymentProviderAdapter {
    const adapter = this.adapters.get(providerName);
    if (!adapter) {
      throw new PaymentError(`Unknown payment provider: ${providerName}`);
    }
    return adapter;
  }

  has(providerName: string): boolean {
    return this.adapters.has(providerName);
  }
}
