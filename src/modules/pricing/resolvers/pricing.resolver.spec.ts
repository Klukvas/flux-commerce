import { PricingResolver } from './pricing.resolver';
import { CurrenciesService, PricingError } from '../services/currencies.service';
import { PriceListsService } from '../services/price-lists.service';
import { DiscountsService } from '../services/discounts.service';
import { CouponsService } from '../services/coupons.service';
import { TaxService } from '../services/tax.service';
import { VariantPricesService } from '../services/variant-prices.service';
import { CouponError } from '../../../common/errors/coupon.error';

describe('PricingResolver', () => {
  let resolver: PricingResolver;
  let currenciesService: jest.Mocked<CurrenciesService>;
  let priceListsService: jest.Mocked<PriceListsService>;
  let discountsService: jest.Mocked<DiscountsService>;
  let couponsService: jest.Mocked<CouponsService>;
  let taxService: jest.Mocked<TaxService>;
  let variantPricesService: jest.Mocked<VariantPricesService>;

  const mockCurrency = { code: 'USD', name: 'US Dollar', symbol: '$', decimalPlaces: 2 };
  const mockPriceList = { id: 'pl-1', name: 'Default', currencyCode: 'USD', isDefault: true };
  const mockDiscount = {
    id: 'disc-1',
    name: '10% Off',
    type: 'PERCENTAGE',
    value: 10,
    isActive: true,
  };
  const mockCoupon = {
    id: 'cpn-1',
    code: 'SAVE10',
    discountId: 'disc-1',
    isActive: true,
  };
  const mockTaxCategory = { id: 'tc-1', name: 'Standard', isDefault: true };
  const mockTaxZone = { id: 'tz-1', name: 'US Zone', countryCodes: ['US'] };
  const mockTaxRate = {
    id: 'tr-1',
    taxCategoryId: 'tc-1',
    taxZoneId: 'tz-1',
    name: 'Sales Tax',
    rate: 0.08,
  };
  const mockVariantPrice = {
    id: 'vp-1',
    variantId: 'var-1',
    currencyCode: 'USD',
    amount: 2500,
  };

  beforeEach(() => {
    currenciesService = {
      findAll: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    } as unknown as jest.Mocked<CurrenciesService>;

    priceListsService = {
      findAll: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    } as unknown as jest.Mocked<PriceListsService>;

    discountsService = {
      findAll: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    } as unknown as jest.Mocked<DiscountsService>;

    couponsService = {
      findAll: jest.fn(),
      create: jest.fn(),
      deactivate: jest.fn(),
    } as unknown as jest.Mocked<CouponsService>;

    taxService = {
      findAllCategories: jest.fn(),
      findAllZones: jest.fn(),
      findAllRates: jest.fn(),
      createCategory: jest.fn(),
      createZone: jest.fn(),
      createRate: jest.fn(),
    } as unknown as jest.Mocked<TaxService>;

    variantPricesService = {
      setPrice: jest.fn(),
      removePrice: jest.fn(),
    } as unknown as jest.Mocked<VariantPricesService>;

    resolver = new PricingResolver(
      currenciesService,
      priceListsService,
      discountsService,
      couponsService,
      taxService,
      variantPricesService,
    );
  });

  // ── currencies query ──────────────────────────────────────

  describe('currencies', () => {
    it('returns all currencies', async () => {
      currenciesService.findAll.mockResolvedValue([mockCurrency as never]);

      const result = await resolver.currencies();

      expect(currenciesService.findAll).toHaveBeenCalled();
      expect(result).toEqual([mockCurrency]);
    });
  });

  // ── createCurrency mutation ───────────────────────────────

  describe('createCurrency', () => {
    it('returns currency on valid input', async () => {
      currenciesService.create.mockResolvedValue(mockCurrency as never);

      const result = await resolver.createCurrency({
        code: 'USD',
        name: 'US Dollar',
        symbol: '$',
        decimalPlaces: 2,
      } as never);

      expect(result).toEqual(expect.objectContaining({ currency: mockCurrency }));
    });

    it('returns validation error for invalid code length', async () => {
      const result = await resolver.createCurrency({
        code: 'US',
        name: 'Dollar',
        symbol: '$',
        decimalPlaces: 2,
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Validation failed',
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([expect.objectContaining({ field: 'code' })]),
        }),
      );
      expect(currenciesService.create).not.toHaveBeenCalled();
    });

    it('returns validation error for lowercase code', async () => {
      const result = await resolver.createCurrency({
        code: 'usd',
        name: 'Dollar',
        symbol: '$',
        decimalPlaces: 2,
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      );
    });

    it('returns validation error for decimalPlaces > 4', async () => {
      const result = await resolver.createCurrency({
        code: 'USD',
        name: 'Dollar',
        symbol: '$',
        decimalPlaces: 5,
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      );
    });

    it('returns validation error on PricingError from service', async () => {
      currenciesService.create.mockRejectedValue(new PricingError('Currency USD already exists'));

      const result = await resolver.createCurrency({
        code: 'USD',
        name: 'US Dollar',
        symbol: '$',
        decimalPlaces: 2,
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Currency USD already exists',
          code: 'VALIDATION_ERROR',
          fields: [{ field: 'code', message: 'Currency USD already exists' }],
        }),
      );
    });

    it('rethrows non-PricingError', async () => {
      currenciesService.create.mockRejectedValue(new Error('DB error'));

      await expect(
        resolver.createCurrency({
          code: 'USD',
          name: 'Dollar',
          symbol: '$',
          decimalPlaces: 2,
        } as never),
      ).rejects.toThrow('DB error');
    });
  });

  // ── updateCurrency mutation ──────────────────────────────

  describe('updateCurrency', () => {
    it('returns updated currency on valid input', async () => {
      const updated = { ...mockCurrency, name: 'Updated Dollar' };
      currenciesService.update.mockResolvedValue(updated as never);

      const result = await resolver.updateCurrency('USD', {
        name: 'Updated Dollar',
      } as never);

      expect(result).toEqual(expect.objectContaining({ currency: updated }));
    });

    it('returns NOT_FOUND when currency does not exist', async () => {
      currenciesService.update.mockResolvedValue(null);

      const result = await resolver.updateCurrency('XXX', {
        name: 'Unknown',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Currency not found',
          code: 'NOT_FOUND',
          entity: 'Currency',
          entityId: 'XXX',
        }),
      );
    });

    it('returns validation error for invalid update data', async () => {
      const result = await resolver.updateCurrency('USD', {
        decimalPlaces: 10,
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      );
      expect(currenciesService.update).not.toHaveBeenCalled();
    });

    it('returns validation error on PricingError from service', async () => {
      currenciesService.update.mockRejectedValue(new PricingError('Currency update failed'));

      const result = await resolver.updateCurrency('USD', {
        name: 'Updated',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Currency update failed',
          code: 'VALIDATION_ERROR',
          fields: [{ field: 'code', message: 'Currency update failed' }],
        }),
      );
    });

    it('rethrows non-PricingError', async () => {
      currenciesService.update.mockRejectedValue(new Error('DB error'));

      await expect(resolver.updateCurrency('USD', { name: 'Updated' } as never)).rejects.toThrow(
        'DB error',
      );
    });
  });

  // ── deleteCurrency mutation ─────────────────────────────

  describe('deleteCurrency', () => {
    it('returns success when deleted', async () => {
      currenciesService.delete.mockResolvedValue(true);

      const result = await resolver.deleteCurrency('USD');

      expect(result).toEqual({ success: true });
    });

    it('returns NOT_FOUND when currency does not exist', async () => {
      currenciesService.delete.mockResolvedValue(false);

      const result = await resolver.deleteCurrency('XXX');

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Currency not found',
          code: 'NOT_FOUND',
          entity: 'Currency',
          entityId: 'XXX',
        }),
      );
    });
  });

  // ── priceLists query ──────────────────────────────────────

  describe('priceLists', () => {
    it('returns all price lists', async () => {
      priceListsService.findAll.mockResolvedValue([mockPriceList as never]);

      const result = await resolver.priceLists();

      expect(result).toEqual([mockPriceList]);
    });
  });

  // ── createPriceList mutation ──────────────────────────────

  describe('createPriceList', () => {
    it('returns price list on valid input', async () => {
      priceListsService.create.mockResolvedValue(mockPriceList as never);

      const result = await resolver.createPriceList({
        name: 'Default',
        currencyCode: 'USD',
      } as never);

      expect(result).toEqual(expect.objectContaining({ priceList: mockPriceList }));
    });

    it('returns validation error for empty name', async () => {
      const result = await resolver.createPriceList({
        name: '',
        currencyCode: 'USD',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([expect.objectContaining({ field: 'name' })]),
        }),
      );
      expect(priceListsService.create).not.toHaveBeenCalled();
    });

    it('returns validation error for invalid currencyCode', async () => {
      const result = await resolver.createPriceList({
        name: 'Default',
        currencyCode: 'us',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      );
    });
  });

  // ── updatePriceList mutation ──────────────────────────────

  describe('updatePriceList', () => {
    it('returns updated price list on valid input', async () => {
      const updated = { ...mockPriceList, name: 'Updated' };
      priceListsService.update.mockResolvedValue(updated as never);

      const result = await resolver.updatePriceList('pl-1', {
        name: 'Updated',
        currencyCode: 'USD',
      } as never);

      expect(result).toEqual(expect.objectContaining({ priceList: updated }));
    });

    it('returns NOT_FOUND when price list does not exist', async () => {
      priceListsService.update.mockResolvedValue(null);

      const result = await resolver.updatePriceList('missing', {
        name: 'X',
        currencyCode: 'USD',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Price list not found',
          code: 'NOT_FOUND',
          entity: 'PriceList',
          entityId: 'missing',
        }),
      );
    });

    it('returns validation error for invalid input', async () => {
      const result = await resolver.updatePriceList('pl-1', {
        name: '',
        currencyCode: 'USD',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      );
      expect(priceListsService.update).not.toHaveBeenCalled();
    });
  });

  // ── deletePriceList mutation ──────────────────────────────

  describe('deletePriceList', () => {
    it('returns success when deleted', async () => {
      priceListsService.delete.mockResolvedValue(true);

      const result = await resolver.deletePriceList('pl-1');

      expect(result).toEqual({ success: true });
    });

    it('returns NOT_FOUND when price list does not exist', async () => {
      priceListsService.delete.mockResolvedValue(false);

      const result = await resolver.deletePriceList('missing');

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Price list not found',
          code: 'NOT_FOUND',
          entity: 'PriceList',
          entityId: 'missing',
        }),
      );
    });
  });

  // ── discounts query ───────────────────────────────────────

  describe('discounts', () => {
    it('returns active discounts by default', async () => {
      discountsService.findAll.mockResolvedValue([mockDiscount as never]);

      const result = await resolver.discounts(undefined);

      expect(discountsService.findAll).toHaveBeenCalledWith(undefined, undefined);
      expect(result).toEqual([mockDiscount]);
    });

    it('passes includeInactive flag', async () => {
      discountsService.findAll.mockResolvedValue([]);

      await resolver.discounts(true);

      expect(discountsService.findAll).toHaveBeenCalledWith(true, undefined);
    });
  });

  // ── createDiscount mutation ───────────────────────────────

  describe('createDiscount', () => {
    it('returns discount on valid input', async () => {
      discountsService.create.mockResolvedValue(mockDiscount as never);

      const result = await resolver.createDiscount({
        name: '10% Off',
        type: 'PERCENTAGE',
        value: 10,
      } as never);

      expect(result).toEqual(expect.objectContaining({ discount: mockDiscount }));
    });

    it('returns validation error for empty name', async () => {
      const result = await resolver.createDiscount({
        name: '',
        type: 'PERCENTAGE',
        value: 10,
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([expect.objectContaining({ field: 'name' })]),
        }),
      );
    });

    it('returns validation error for negative value', async () => {
      const result = await resolver.createDiscount({
        name: 'Discount',
        type: 'PERCENTAGE',
        value: -5,
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      );
    });

    it('returns validation error for invalid type', async () => {
      const result = await resolver.createDiscount({
        name: 'Discount',
        type: 'INVALID',
        value: 10,
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      );
    });
  });

  // ── updateDiscount mutation ───────────────────────────────

  describe('updateDiscount', () => {
    it('returns updated discount on valid input', async () => {
      const updated = { ...mockDiscount, name: 'Updated' };
      discountsService.update.mockResolvedValue(updated as never);

      const result = await resolver.updateDiscount('disc-1', {
        name: 'Updated',
      } as never);

      expect(result).toEqual(expect.objectContaining({ discount: updated }));
    });

    it('returns NOT_FOUND when discount does not exist', async () => {
      discountsService.update.mockResolvedValue(null);

      const result = await resolver.updateDiscount('missing', {
        name: 'X',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Discount not found',
          code: 'NOT_FOUND',
          entity: 'Discount',
          entityId: 'missing',
        }),
      );
    });

    it('returns validation error for invalid update data', async () => {
      const result = await resolver.updateDiscount('disc-1', {
        value: -10,
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      );
      expect(discountsService.update).not.toHaveBeenCalled();
    });
  });

  // ── deleteDiscount mutation ───────────────────────────────

  describe('deleteDiscount', () => {
    it('returns success when deleted', async () => {
      discountsService.delete.mockResolvedValue(true);

      const result = await resolver.deleteDiscount('disc-1');

      expect(result).toEqual({ success: true });
    });

    it('returns NOT_FOUND when discount does not exist', async () => {
      discountsService.delete.mockResolvedValue(false);

      const result = await resolver.deleteDiscount('missing');

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Discount not found',
          code: 'NOT_FOUND',
          entity: 'Discount',
          entityId: 'missing',
        }),
      );
    });
  });

  // ── coupons query ─────────────────────────────────────────

  describe('coupons', () => {
    it('returns all coupons', async () => {
      couponsService.findAll.mockResolvedValue([mockCoupon as never]);

      const result = await resolver.coupons();

      expect(couponsService.findAll).toHaveBeenCalled();
      expect(result).toEqual([mockCoupon]);
    });
  });

  // ── createCoupon mutation ─────────────────────────────────

  describe('createCoupon', () => {
    it('returns coupon on valid input', async () => {
      couponsService.create.mockResolvedValue(mockCoupon as never);

      const result = await resolver.createCoupon({
        discountId: 'disc-1',
        code: 'SAVE10',
      } as never);

      expect(result).toEqual(expect.objectContaining({ coupon: mockCoupon }));
    });

    it('returns validation error for empty code', async () => {
      const result = await resolver.createCoupon({
        discountId: 'disc-1',
        code: '',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([expect.objectContaining({ field: 'code' })]),
        }),
      );
      expect(couponsService.create).not.toHaveBeenCalled();
    });

    it('returns validation error for empty discountId', async () => {
      const result = await resolver.createCoupon({
        discountId: '',
        code: 'SAVE10',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      );
    });

    it('returns validation error on CouponError from service', async () => {
      couponsService.create.mockRejectedValue(
        new CouponError('Coupon code already exists', 'INVALID'),
      );

      const result = await resolver.createCoupon({
        discountId: 'disc-1',
        code: 'SAVE10',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Coupon code already exists',
          code: 'VALIDATION_ERROR',
          fields: [{ field: 'code', message: 'Coupon code already exists' }],
        }),
      );
    });

    it('rethrows non-CouponError', async () => {
      couponsService.create.mockRejectedValue(new Error('DB error'));

      await expect(
        resolver.createCoupon({
          discountId: 'disc-1',
          code: 'SAVE10',
        } as never),
      ).rejects.toThrow('DB error');
    });
  });

  // ── deactivateCoupon mutation ─────────────────────────────

  describe('deactivateCoupon', () => {
    it('returns deactivated coupon on success', async () => {
      const deactivated = { ...mockCoupon, isActive: false };
      couponsService.deactivate.mockResolvedValue(deactivated as never);

      const result = await resolver.deactivateCoupon('cpn-1');

      expect(couponsService.deactivate).toHaveBeenCalledWith('cpn-1');
      expect(result).toEqual(expect.objectContaining({ coupon: deactivated }));
    });

    it('returns NOT_FOUND when coupon does not exist', async () => {
      couponsService.deactivate.mockResolvedValue(null);

      const result = await resolver.deactivateCoupon('missing');

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Coupon not found',
          code: 'NOT_FOUND',
          entity: 'Coupon',
          entityId: 'missing',
        }),
      );
    });
  });

  // ── setVariantPrice mutation ──────────────────────────────

  describe('setVariantPrice', () => {
    it('returns variant price on valid input', async () => {
      variantPricesService.setPrice.mockResolvedValue(mockVariantPrice as never);

      const result = await resolver.setVariantPrice({
        variantId: 'var-1',
        currencyCode: 'USD',
        amount: 2500,
      } as never);

      expect(result).toEqual(expect.objectContaining({ variantPrice: mockVariantPrice }));
    });

    it('returns validation error for invalid currency code', async () => {
      const result = await resolver.setVariantPrice({
        variantId: 'var-1',
        currencyCode: 'us',
        amount: 2500,
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      );
      expect(variantPricesService.setPrice).not.toHaveBeenCalled();
    });

    it('returns validation error for negative amount', async () => {
      const result = await resolver.setVariantPrice({
        variantId: 'var-1',
        currencyCode: 'USD',
        amount: -100,
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      );
    });

    it('returns validation error for empty variantId', async () => {
      const result = await resolver.setVariantPrice({
        variantId: '',
        currencyCode: 'USD',
        amount: 2500,
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      );
    });
  });

  // ── removeVariantPrice mutation ───────────────────────────

  describe('removeVariantPrice', () => {
    it('returns success when price removed', async () => {
      variantPricesService.removePrice.mockResolvedValue(true as never);

      const result = await resolver.removeVariantPrice('var-1', 'USD', undefined);

      expect(variantPricesService.removePrice).toHaveBeenCalledWith('var-1', 'USD', undefined);
      expect(result).toEqual({ success: true });
    });

    it('passes priceListId when provided', async () => {
      variantPricesService.removePrice.mockResolvedValue(true as never);

      await resolver.removeVariantPrice('var-1', 'USD', 'pl-1');

      expect(variantPricesService.removePrice).toHaveBeenCalledWith('var-1', 'USD', 'pl-1');
    });

    it('returns NOT_FOUND when price does not exist', async () => {
      variantPricesService.removePrice.mockResolvedValue(null as never);

      const result = await resolver.removeVariantPrice('var-1', 'USD', undefined);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Variant price not found',
          code: 'NOT_FOUND',
          entity: 'VariantPrice',
          entityId: 'var-1:USD',
        }),
      );
    });
  });

  // ── taxCategories query ───────────────────────────────────

  describe('taxCategories', () => {
    it('returns all tax categories', async () => {
      taxService.findAllCategories.mockResolvedValue([mockTaxCategory as never]);

      const result = await resolver.taxCategories();

      expect(taxService.findAllCategories).toHaveBeenCalled();
      expect(result).toEqual([mockTaxCategory]);
    });
  });

  // ── taxZones query ────────────────────────────────────────

  describe('taxZones', () => {
    it('returns all tax zones', async () => {
      taxService.findAllZones.mockResolvedValue([mockTaxZone as never]);

      const result = await resolver.taxZones();

      expect(result).toEqual([mockTaxZone]);
    });
  });

  // ── taxRates query ────────────────────────────────────────

  describe('taxRates', () => {
    it('returns all tax rates with rate converted to number', async () => {
      const rateWithDecimal = { ...mockTaxRate, rate: '0.08' };
      taxService.findAllRates.mockResolvedValue([rateWithDecimal as never]);

      const result = await resolver.taxRates();

      expect(result).toEqual([expect.objectContaining({ rate: 0.08 })]);
    });
  });

  // ── createTaxCategory mutation ────────────────────────────

  describe('createTaxCategory', () => {
    it('returns tax category on valid input', async () => {
      taxService.createCategory.mockResolvedValue(mockTaxCategory as never);

      const result = await resolver.createTaxCategory({
        name: 'Standard',
      } as never);

      expect(result).toEqual(expect.objectContaining({ taxCategory: mockTaxCategory }));
    });

    it('returns validation error for empty name', async () => {
      const result = await resolver.createTaxCategory({
        name: '',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([expect.objectContaining({ field: 'name' })]),
        }),
      );
      expect(taxService.createCategory).not.toHaveBeenCalled();
    });

    it('returns validation error on PricingError from service', async () => {
      taxService.createCategory.mockRejectedValue(new PricingError('Tax category already exists'));

      const result = await resolver.createTaxCategory({
        name: 'Standard',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Tax category already exists',
          code: 'VALIDATION_ERROR',
          fields: [{ field: 'name', message: 'Tax category already exists' }],
        }),
      );
    });

    it('rethrows non-PricingError', async () => {
      taxService.createCategory.mockRejectedValue(new Error('Connection lost'));

      await expect(resolver.createTaxCategory({ name: 'Standard' } as never)).rejects.toThrow(
        'Connection lost',
      );
    });
  });

  // ── createTaxZone mutation ────────────────────────────────

  describe('createTaxZone', () => {
    it('returns tax zone on valid input', async () => {
      taxService.createZone.mockResolvedValue(mockTaxZone as never);

      const result = await resolver.createTaxZone({
        name: 'US Zone',
        countryCodes: ['US'],
      } as never);

      expect(result).toEqual(expect.objectContaining({ taxZone: mockTaxZone }));
    });

    it('returns validation error for empty name', async () => {
      const result = await resolver.createTaxZone({
        name: '',
        countryCodes: ['US'],
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      );
      expect(taxService.createZone).not.toHaveBeenCalled();
    });

    it('returns validation error for empty countryCodes array', async () => {
      const result = await resolver.createTaxZone({
        name: 'Zone',
        countryCodes: [],
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      );
    });
  });

  // ── createTaxRate mutation ────────────────────────────────

  describe('createTaxRate', () => {
    it('returns tax rate on valid input', async () => {
      taxService.createRate.mockResolvedValue(mockTaxRate as never);

      const result = await resolver.createTaxRate({
        taxCategoryId: 'tc-1',
        taxZoneId: 'tz-1',
        name: 'Sales Tax',
        rate: 0.08,
      } as never);

      expect(result).toEqual(expect.objectContaining({ taxRate: mockTaxRate }));
    });

    it('returns validation error for empty name', async () => {
      const result = await resolver.createTaxRate({
        taxCategoryId: 'tc-1',
        taxZoneId: 'tz-1',
        name: '',
        rate: 0.08,
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      );
      expect(taxService.createRate).not.toHaveBeenCalled();
    });

    it('returns validation error for rate > 1', async () => {
      const result = await resolver.createTaxRate({
        taxCategoryId: 'tc-1',
        taxZoneId: 'tz-1',
        name: 'Tax',
        rate: 1.5,
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      );
    });

    it('returns validation error for negative rate', async () => {
      const result = await resolver.createTaxRate({
        taxCategoryId: 'tc-1',
        taxZoneId: 'tz-1',
        name: 'Tax',
        rate: -0.1,
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      );
    });

    it('returns validation error on PricingError from service', async () => {
      taxService.createRate.mockRejectedValue(new PricingError('Tax category not found'));

      const result = await resolver.createTaxRate({
        taxCategoryId: 'tc-1',
        taxZoneId: 'tz-1',
        name: 'Tax',
        rate: 0.1,
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Tax category not found',
          code: 'VALIDATION_ERROR',
          fields: [{ field: 'taxCategoryId', message: 'Tax category not found' }],
        }),
      );
    });

    it('rethrows non-PricingError', async () => {
      taxService.createRate.mockRejectedValue(new Error('DB error'));

      await expect(
        resolver.createTaxRate({
          taxCategoryId: 'tc-1',
          taxZoneId: 'tz-1',
          name: 'Tax',
          rate: 0.1,
        } as never),
      ).rejects.toThrow('DB error');
    });
  });
});
