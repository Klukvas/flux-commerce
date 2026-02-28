import { Module } from '@nestjs/common';
import { CustomerProfileService } from './services/customer-profile.service.js';
import { CustomerAddressesService } from './services/customer-addresses.service.js';
import { CustomerPreferencesService } from './services/customer-preferences.service.js';
import { CustomerProfileResolver } from './resolvers/customer-profile.resolver.js';

@Module({
  providers: [
    CustomerProfileService,
    CustomerAddressesService,
    CustomerPreferencesService,
    CustomerProfileResolver,
  ],
  exports: [CustomerProfileService, CustomerAddressesService],
})
export class CustomerProfileModule {}
