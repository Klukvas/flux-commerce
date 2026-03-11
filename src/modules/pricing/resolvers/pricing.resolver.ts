import { Resolver, Query, Mutation, Args } from '@nestjs/graphql';
import { Public } from '../../../common/decorators/public.decorator.js';
import { Roles } from '../../../common/decorators/roles.decorator.js';
import { CurrentUser } from '../../../common/decorators/current-user.decorator.js';
import { CurrentChannel } from '../../../common/decorators/current-channel.decorator.js';
import type { CachedChannelData } from '../../../common/graphql/gql-context.type.js';
import { getEffectiveChannelId } from '../../../common/utils/channel-scope.js';
import { CouponError } from '../../../common/errors/coupon.error.js';
import { CurrencyModel } from '../models/currency.model.js';
import { PriceListModel } from '../models/price-list.model.js';
import { DiscountModel } from '../models/discount.model.js';
import { CouponModel } from '../models/coupon.model.js';
import { TaxCategoryModel } from '../models/tax-category.model.js';
import { TaxZoneModel } from '../models/tax-zone.model.js';
import { TaxRateModel } from '../models/tax-rate.model.js';
import {
  CreateCurrencyPayload,
  UpdateCurrencyPayload,
  DeleteCurrencyPayload,
  CreatePriceListPayload,
  UpdatePriceListPayload,
  DeletePriceListPayload,
  CreateDiscountPayload,
  UpdateDiscountPayload,
  DeleteDiscountPayload,
  CreateCouponPayload,
  DeactivateCouponPayload,
  SetVariantPricePayload,
  RemoveVariantPricePayload,
  CreateTaxCategoryPayload,
  CreateTaxZonePayload,
  CreateTaxRatePayload,
} from '../models/pricing-payloads.model.js';
import { CreateCurrencyInput, createCurrencySchema } from '../dto/create-currency.input.js';
import { UpdateCurrencyInput, updateCurrencySchema } from '../dto/update-currency.input.js';
import { CreatePriceListInput, createPriceListSchema } from '../dto/create-price-list.input.js';
import { CreateDiscountInput, createDiscountSchema } from '../dto/create-discount.input.js';
import { UpdateDiscountInput, updateDiscountSchema } from '../dto/update-discount.input.js';
import { CreateCouponInput, createCouponSchema } from '../dto/create-coupon.input.js';
import {
  CreateTaxCategoryInput,
  createTaxCategorySchema,
} from '../dto/create-tax-category.input.js';
import { CreateTaxZoneInput, createTaxZoneSchema } from '../dto/create-tax-zone.input.js';
import { CreateTaxRateInput, createTaxRateSchema } from '../dto/create-tax-rate.input.js';
import { SetVariantPriceInput, setVariantPriceSchema } from '../dto/set-variant-price.input.js';
import { CurrenciesService, PricingError } from '../services/currencies.service.js';
import { PriceListsService } from '../services/price-lists.service.js';
import { DiscountsService } from '../services/discounts.service.js';
import { CouponsService } from '../services/coupons.service.js';
import { TaxService } from '../services/tax.service.js';
import { VariantPricesService } from '../services/variant-prices.service.js';

@Resolver()
export class PricingResolver {
  constructor(
    private readonly currenciesService: CurrenciesService,
    private readonly priceListsService: PriceListsService,
    private readonly discountsService: DiscountsService,
    private readonly couponsService: CouponsService,
    private readonly taxService: TaxService,
    private readonly variantPricesService: VariantPricesService,
  ) {}

  // ── Currency Queries & Mutations ──────────────────────────

  @Public()
  @Query(() => [CurrencyModel])
  async currencies(): Promise<CurrencyModel[]> {
    return this.currenciesService.findAll() as Promise<CurrencyModel[]>;
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => CreateCurrencyPayload)
  async createCurrency(
    @Args('input') input: CreateCurrencyInput,
  ): Promise<typeof CreateCurrencyPayload> {
    const validation = createCurrencySchema.safeParse(input);
    if (!validation.success) {
      return {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        fields: validation.error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      };
    }

    try {
      const currency = await this.currenciesService.create(validation.data);
      return { currency: currency as unknown as CurrencyModel };
    } catch (error) {
      if (error instanceof PricingError) {
        return {
          message: error.message,
          code: 'VALIDATION_ERROR',
          fields: [{ field: 'code', message: error.message }],
        };
      }
      throw error;
    }
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => UpdateCurrencyPayload)
  async updateCurrency(
    @Args('code') code: string,
    @Args('input') input: UpdateCurrencyInput,
  ): Promise<typeof UpdateCurrencyPayload> {
    const validation = updateCurrencySchema.safeParse(input);
    if (!validation.success) {
      return {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        fields: validation.error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      };
    }

    try {
      const result = await this.currenciesService.update(code, validation.data);
      if (!result) {
        return {
          message: 'Currency not found',
          code: 'NOT_FOUND',
          entity: 'Currency',
          entityId: code,
        };
      }
      return { currency: result as unknown as CurrencyModel };
    } catch (error) {
      if (error instanceof PricingError) {
        return {
          message: error.message,
          code: 'VALIDATION_ERROR',
          fields: [{ field: 'code', message: error.message }],
        };
      }
      throw error;
    }
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => DeleteCurrencyPayload)
  async deleteCurrency(@Args('code') code: string): Promise<typeof DeleteCurrencyPayload> {
    const result = await this.currenciesService.delete(code);
    if (!result) {
      return {
        message: 'Currency not found',
        code: 'NOT_FOUND',
        entity: 'Currency',
        entityId: code,
      };
    }
    return { success: true };
  }

  // ── PriceList Queries & Mutations ─────────────────────────

  @Roles('admin', 'superadmin')
  @Query(() => [PriceListModel])
  async priceLists(
    @CurrentUser() user?: { salesChannelId?: string | null },
    @CurrentChannel() channel?: CachedChannelData,
  ): Promise<PriceListModel[]> {
    const channelId = getEffectiveChannelId(user, channel?.id);
    return this.priceListsService.findAll(channelId) as Promise<PriceListModel[]>;
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => CreatePriceListPayload)
  async createPriceList(
    @Args('input') input: CreatePriceListInput,
  ): Promise<typeof CreatePriceListPayload> {
    const validation = createPriceListSchema.safeParse(input);
    if (!validation.success) {
      return {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        fields: validation.error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      };
    }

    const priceList = await this.priceListsService.create(validation.data);
    return { priceList: priceList as unknown as PriceListModel };
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => UpdatePriceListPayload)
  async updatePriceList(
    @Args('id') id: string,
    @Args('input') input: CreatePriceListInput,
  ): Promise<typeof UpdatePriceListPayload> {
    const validation = createPriceListSchema.safeParse(input);
    if (!validation.success) {
      return {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        fields: validation.error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      };
    }

    const result = await this.priceListsService.update(id, validation.data);
    if (!result) {
      return {
        message: 'Price list not found',
        code: 'NOT_FOUND',
        entity: 'PriceList',
        entityId: id,
      };
    }
    return { priceList: result as unknown as PriceListModel };
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => DeletePriceListPayload)
  async deletePriceList(@Args('id') id: string): Promise<typeof DeletePriceListPayload> {
    const result = await this.priceListsService.delete(id);
    if (!result) {
      return {
        message: 'Price list not found',
        code: 'NOT_FOUND',
        entity: 'PriceList',
        entityId: id,
      };
    }
    return { success: true };
  }

  // ── Discount Queries & Mutations ──────────────────────────

  @Roles('admin', 'superadmin')
  @Query(() => [DiscountModel])
  async discounts(
    @Args('includeInactive', { nullable: true }) includeInactive?: boolean,
    @CurrentUser() user?: { salesChannelId?: string | null },
    @CurrentChannel() channel?: CachedChannelData,
  ): Promise<DiscountModel[]> {
    const channelId = getEffectiveChannelId(user, channel?.id);
    return this.discountsService.findAll(includeInactive, channelId) as Promise<DiscountModel[]>;
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => CreateDiscountPayload)
  async createDiscount(
    @Args('input') input: CreateDiscountInput,
  ): Promise<typeof CreateDiscountPayload> {
    const validation = createDiscountSchema.safeParse(input);
    if (!validation.success) {
      return {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        fields: validation.error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      };
    }

    const discount = await this.discountsService.create(validation.data);
    return { discount: discount as unknown as DiscountModel };
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => UpdateDiscountPayload)
  async updateDiscount(
    @Args('id') id: string,
    @Args('input') input: UpdateDiscountInput,
  ): Promise<typeof UpdateDiscountPayload> {
    const validation = updateDiscountSchema.safeParse(input);
    if (!validation.success) {
      return {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        fields: validation.error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      };
    }

    const result = await this.discountsService.update(id, validation.data);
    if (!result) {
      return {
        message: 'Discount not found',
        code: 'NOT_FOUND',
        entity: 'Discount',
        entityId: id,
      };
    }
    return { discount: result as unknown as DiscountModel };
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => DeleteDiscountPayload)
  async deleteDiscount(@Args('id') id: string): Promise<typeof DeleteDiscountPayload> {
    const result = await this.discountsService.delete(id);
    if (!result) {
      return {
        message: 'Discount not found',
        code: 'NOT_FOUND',
        entity: 'Discount',
        entityId: id,
      };
    }
    return { success: true };
  }

  // ── Coupon Queries & Mutations ────────────────────────────

  @Roles('admin', 'superadmin')
  @Query(() => [CouponModel])
  async coupons(): Promise<CouponModel[]> {
    return this.couponsService.findAll() as Promise<CouponModel[]>;
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => CreateCouponPayload)
  async createCoupon(@Args('input') input: CreateCouponInput): Promise<typeof CreateCouponPayload> {
    const validation = createCouponSchema.safeParse(input);
    if (!validation.success) {
      return {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        fields: validation.error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      };
    }

    try {
      const coupon = await this.couponsService.create(validation.data);
      return { coupon: coupon as unknown as CouponModel };
    } catch (error) {
      if (error instanceof CouponError) {
        return {
          message: error.message,
          code: 'VALIDATION_ERROR',
          fields: [{ field: 'code', message: error.message }],
        };
      }
      throw error;
    }
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => DeactivateCouponPayload)
  async deactivateCoupon(@Args('id') id: string): Promise<typeof DeactivateCouponPayload> {
    const result = await this.couponsService.deactivate(id);
    if (!result) {
      return {
        message: 'Coupon not found',
        code: 'NOT_FOUND',
        entity: 'Coupon',
        entityId: id,
      };
    }
    return { coupon: result as unknown as CouponModel };
  }

  // ── VariantPrice Mutations ────────────────────────────────

  @Roles('admin', 'superadmin')
  @Mutation(() => SetVariantPricePayload)
  async setVariantPrice(
    @Args('input') input: SetVariantPriceInput,
  ): Promise<typeof SetVariantPricePayload> {
    const validation = setVariantPriceSchema.safeParse(input);
    if (!validation.success) {
      return {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        fields: validation.error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      };
    }

    const variantPrice = await this.variantPricesService.setPrice(validation.data);
    return {
      variantPrice:
        variantPrice as unknown as import('../models/pricing-payloads.model.js').VariantPriceModel,
    };
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => RemoveVariantPricePayload)
  async removeVariantPrice(
    @Args('variantId') variantId: string,
    @Args('currencyCode') currencyCode: string,
    @Args('priceListId', { nullable: true }) priceListId?: string,
  ): Promise<typeof RemoveVariantPricePayload> {
    const result = await this.variantPricesService.removePrice(
      variantId,
      currencyCode,
      priceListId,
    );
    if (!result) {
      return {
        message: 'Variant price not found',
        code: 'NOT_FOUND',
        entity: 'VariantPrice',
        entityId: `${variantId}:${currencyCode}`,
      };
    }
    return { success: true };
  }

  // ── Tax Queries & Mutations ───────────────────────────────

  @Public()
  @Query(() => [TaxCategoryModel])
  async taxCategories(): Promise<TaxCategoryModel[]> {
    return this.taxService.findAllCategories() as Promise<TaxCategoryModel[]>;
  }

  @Public()
  @Query(() => [TaxZoneModel])
  async taxZones(): Promise<TaxZoneModel[]> {
    return this.taxService.findAllZones() as Promise<TaxZoneModel[]>;
  }

  @Public()
  @Query(() => [TaxRateModel])
  async taxRates(): Promise<TaxRateModel[]> {
    const rates = await this.taxService.findAllRates();
    return rates.map((r) => ({ ...r, rate: Number(r.rate) })) as TaxRateModel[];
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => CreateTaxCategoryPayload)
  async createTaxCategory(
    @Args('input') input: CreateTaxCategoryInput,
  ): Promise<typeof CreateTaxCategoryPayload> {
    const validation = createTaxCategorySchema.safeParse(input);
    if (!validation.success) {
      return {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        fields: validation.error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      };
    }

    try {
      const taxCategory = await this.taxService.createCategory(validation.data);
      return { taxCategory: taxCategory as unknown as TaxCategoryModel };
    } catch (error) {
      if (error instanceof PricingError) {
        return {
          message: error.message,
          code: 'VALIDATION_ERROR',
          fields: [{ field: 'name', message: error.message }],
        };
      }
      throw error;
    }
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => CreateTaxZonePayload)
  async createTaxZone(
    @Args('input') input: CreateTaxZoneInput,
  ): Promise<typeof CreateTaxZonePayload> {
    const validation = createTaxZoneSchema.safeParse(input);
    if (!validation.success) {
      return {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        fields: validation.error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      };
    }

    const taxZone = await this.taxService.createZone(validation.data);
    return { taxZone: taxZone as unknown as TaxZoneModel };
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => CreateTaxRatePayload)
  async createTaxRate(
    @Args('input') input: CreateTaxRateInput,
  ): Promise<typeof CreateTaxRatePayload> {
    const validation = createTaxRateSchema.safeParse(input);
    if (!validation.success) {
      return {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        fields: validation.error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      };
    }

    try {
      const taxRate = await this.taxService.createRate(validation.data);
      return { taxRate: taxRate as unknown as TaxRateModel };
    } catch (error) {
      if (error instanceof PricingError) {
        return {
          message: error.message,
          code: 'VALIDATION_ERROR',
          fields: [{ field: 'taxCategoryId', message: error.message }],
        };
      }
      throw error;
    }
  }
}
