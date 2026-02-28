import { Module } from '@nestjs/common';
import { CurrenciesService } from './services/currencies.service.js';
import { PriceListsService } from './services/price-lists.service.js';
import { DiscountsService } from './services/discounts.service.js';
import { CouponsService } from './services/coupons.service.js';
import { TaxService } from './services/tax.service.js';
import { VariantPricesService } from './services/variant-prices.service.js';
import { PricingResolver } from './resolvers/pricing.resolver.js';

@Module({
  providers: [
    CurrenciesService,
    PriceListsService,
    DiscountsService,
    CouponsService,
    TaxService,
    VariantPricesService,
    PricingResolver,
  ],
  exports: [CouponsService, VariantPricesService, TaxService],
})
export class PricingModule {}
