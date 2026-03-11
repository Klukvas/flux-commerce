import { Resolver, Query, Mutation, Args, Int } from '@nestjs/graphql';
import { Inject } from '@nestjs/common';
import { FulfillmentStatus } from '@prisma/client';
import { z } from 'zod';
import { Public } from '../../../common/decorators/public.decorator.js';
import { Roles } from '../../../common/decorators/roles.decorator.js';
import { CurrentUser } from '../../../common/decorators/current-user.decorator.js';
import { CurrentChannel } from '../../../common/decorators/current-channel.decorator.js';
import type { CachedChannelData } from '../../../common/graphql/gql-context.type.js';
import { getEffectiveChannelId } from '../../../common/utils/channel-scope.js';
import { CarrierError } from '../../../common/errors/carrier.error.js';
import { ShippingZoneModel } from '../models/shipping-zone.model.js';
import { ShippingMethodModel } from '../models/shipping-method.model.js';
import { ShippingRateModel } from '../models/shipping-rate.model.js';
import { ShippingMethodQuote } from '../models/shipping-method-quote.model.js';
import '../models/shipping-enums.js';
import {
  CarrierCityModel,
  CarrierWarehouseModel,
  CarrierRateModel,
  TrackingResultModel,
  CreateShipmentPayload,
} from '../models/carrier.model.js';
import {
  CreateShippingZonePayload,
  CreateShippingMethodPayload,
  CreateShippingRatePayload,
  CreateFulfillmentPayload,
  UpdateFulfillmentStatusPayload,
} from '../models/shipping-payloads.model.js';
import {
  CreateShippingZoneInput,
  createShippingZoneSchema,
} from '../dto/create-shipping-zone.input.js';
import {
  CreateShippingMethodInput,
  createShippingMethodSchema,
} from '../dto/create-shipping-method.input.js';
import {
  CreateShippingRateInput,
  createShippingRateSchema,
} from '../dto/create-shipping-rate.input.js';
import {
  CreateFulfillmentInput,
  createFulfillmentSchema,
} from '../dto/create-fulfillment.input.js';
import {
  SearchCitiesInput,
  searchCitiesSchema,
  SearchWarehousesInput,
  searchWarehousesSchema,
  GetCarrierRatesInput,
  getCarrierRatesSchema,
  CreateShipmentInput,
  createShipmentSchema,
} from '../dto/carrier-inputs.js';
import { ShippingZonesService } from '../services/shipping-zones.service.js';
import { ShippingMethodsService } from '../services/shipping-methods.service.js';
import { ShippingRatesService } from '../services/shipping-rates.service.js';
import { FulfillmentsService, FulfillmentError } from '../services/fulfillments.service.js';
import {
  CARRIER_PROVIDER_REGISTRY,
  type CarrierProviderRegistry,
} from '../adapters/carrier-provider.interface.js';

const availableShippingMethodsSchema = z.object({
  countryCode: z.string().length(2),
  currencyCode: z.string().length(3),
  subtotal: z.number().int().nonnegative(),
  stateCode: z.string().optional(),
});

const trackShipmentSchema = z.object({
  carrier: z.string().min(1),
  trackingNumber: z.string().min(1),
});

@Resolver()
export class ShippingResolver {
  constructor(
    private readonly zones: ShippingZonesService,
    private readonly methods: ShippingMethodsService,
    private readonly rates: ShippingRatesService,
    private readonly fulfillments: FulfillmentsService,
    @Inject(CARRIER_PROVIDER_REGISTRY)
    private readonly carrierRegistry: CarrierProviderRegistry,
  ) {}

  // ── Queries ──────────────────────────────────────────────────

  @Public()
  @Query(() => [ShippingMethodQuote])
  async availableShippingMethods(
    @Args('countryCode') countryCode: string,
    @Args('subtotal', { type: () => Int }) subtotal: number,
    @Args('currencyCode') currencyCode: string,
    @Args('stateCode', { nullable: true }) stateCode?: string,
    @CurrentChannel() channel?: CachedChannelData,
  ): Promise<ShippingMethodQuote[]> {
    const validation = availableShippingMethodsSchema.safeParse({
      countryCode,
      currencyCode,
      subtotal,
      stateCode,
    });
    if (!validation.success) return [];

    return this.rates.getAvailableRates(
      validation.data.countryCode,
      validation.data.stateCode,
      validation.data.subtotal,
      validation.data.currencyCode,
      channel?.id,
    ) as Promise<ShippingMethodQuote[]>;
  }

  @Roles('admin', 'superadmin')
  @Query(() => [ShippingZoneModel])
  async shippingZones(): Promise<ShippingZoneModel[]> {
    return this.zones.findAll() as Promise<ShippingZoneModel[]>;
  }

  @Roles('admin', 'superadmin')
  @Query(() => [ShippingMethodModel])
  async shippingMethods(): Promise<ShippingMethodModel[]> {
    return this.methods.findAll() as Promise<ShippingMethodModel[]>;
  }

  @Roles('admin', 'superadmin')
  @Query(() => [ShippingRateModel])
  async shippingRates(
    @CurrentUser() user?: { salesChannelId?: string | null },
    @CurrentChannel() channel?: CachedChannelData,
  ): Promise<ShippingRateModel[]> {
    const channelId = getEffectiveChannelId(user, channel?.id);
    return this.rates.findAll(channelId) as Promise<ShippingRateModel[]>;
  }

  // ── Carrier Queries ────────────────────────────────────────────

  @Public()
  @Query(() => [CarrierCityModel])
  async searchCarrierCities(@Args('input') input: SearchCitiesInput): Promise<CarrierCityModel[]> {
    const validation = searchCitiesSchema.safeParse(input);
    if (!validation.success) return [];
    if (!this.carrierRegistry.has(validation.data.carrier)) return [];

    const adapter = this.carrierRegistry.get(validation.data.carrier);
    const cities = await adapter.searchCities(validation.data.query);
    return cities as CarrierCityModel[];
  }

  @Public()
  @Query(() => [CarrierWarehouseModel])
  async searchCarrierWarehouses(
    @Args('input') input: SearchWarehousesInput,
  ): Promise<CarrierWarehouseModel[]> {
    const validation = searchWarehousesSchema.safeParse(input);
    if (!validation.success) return [];
    if (!this.carrierRegistry.has(validation.data.carrier)) return [];

    const adapter = this.carrierRegistry.get(validation.data.carrier);
    const warehouses = await adapter.searchWarehouses(
      validation.data.cityRef,
      validation.data.query,
    );
    return warehouses as CarrierWarehouseModel[];
  }

  @Roles('admin', 'superadmin')
  @Query(() => [CarrierRateModel])
  async getCarrierRates(@Args('input') input: GetCarrierRatesInput): Promise<CarrierRateModel[]> {
    const validation = getCarrierRatesSchema.safeParse(input);
    if (!validation.success) return [];

    const adapter = this.carrierRegistry.get(validation.data.carrier);
    const rates = await adapter.getRates({
      citySenderRef: validation.data.citySenderRef,
      cityRecipientRef: validation.data.cityRecipientRef,
      weight: validation.data.weight,
      cost: validation.data.cost,
      seatsAmount: validation.data.seatsAmount,
    });
    return rates as CarrierRateModel[];
  }

  @Roles('admin', 'superadmin')
  @Query(() => TrackingResultModel)
  async trackShipment(
    @Args('carrier') carrier: string,
    @Args('trackingNumber') trackingNumber: string,
  ): Promise<TrackingResultModel> {
    const validation = trackShipmentSchema.safeParse({ carrier, trackingNumber });
    if (!validation.success) {
      throw new CarrierError('Invalid tracking parameters');
    }

    const adapter = this.carrierRegistry.get(validation.data.carrier);
    return adapter.trackShipment(validation.data.trackingNumber) as Promise<TrackingResultModel>;
  }

  // ── Mutations ────────────────────────────────────────────────

  @Roles('admin', 'superadmin')
  @Mutation(() => CreateShippingZonePayload)
  async createShippingZone(
    @Args('input') input: CreateShippingZoneInput,
  ): Promise<typeof CreateShippingZonePayload> {
    const validation = createShippingZoneSchema.safeParse(input);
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
    const shippingZone = await this.zones.create(validation.data);
    return { shippingZone } as typeof CreateShippingZonePayload;
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => CreateShippingMethodPayload)
  async createShippingMethod(
    @Args('input') input: CreateShippingMethodInput,
  ): Promise<typeof CreateShippingMethodPayload> {
    const validation = createShippingMethodSchema.safeParse(input);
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
    const shippingMethod = await this.methods.create(validation.data);
    return { shippingMethod } as typeof CreateShippingMethodPayload;
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => CreateShippingRatePayload)
  async createShippingRate(
    @Args('input') input: CreateShippingRateInput,
  ): Promise<typeof CreateShippingRatePayload> {
    const validation = createShippingRateSchema.safeParse(input);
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
    const shippingRate = await this.rates.create(validation.data);
    return { shippingRate } as typeof CreateShippingRatePayload;
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => CreateFulfillmentPayload)
  async createFulfillment(
    @Args('input') input: CreateFulfillmentInput,
  ): Promise<typeof CreateFulfillmentPayload> {
    const validation = createFulfillmentSchema.safeParse(input);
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
      const fulfillment = await this.fulfillments.create(validation.data);
      return { fulfillment } as typeof CreateFulfillmentPayload;
    } catch (error) {
      if (error instanceof FulfillmentError) {
        return {
          message: error.message,
          code: 'NOT_FOUND',
          entity: 'Order',
          entityId: validation.data.orderId,
        };
      }
      throw error;
    }
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => UpdateFulfillmentStatusPayload)
  async updateFulfillmentStatus(
    @Args('fulfillmentId') fulfillmentId: string,
    @Args('status', { type: () => FulfillmentStatus }) status: FulfillmentStatus,
  ): Promise<typeof UpdateFulfillmentStatusPayload> {
    try {
      const fulfillment = await this.fulfillments.updateStatus(fulfillmentId, status);
      if (!fulfillment) {
        return {
          message: 'Fulfillment not found',
          code: 'NOT_FOUND',
          entity: 'Fulfillment',
          entityId: fulfillmentId,
        };
      }
      return { fulfillment } as typeof UpdateFulfillmentStatusPayload;
    } catch (error) {
      if (error instanceof FulfillmentError) {
        return {
          message: error.message,
          code: 'NOT_FOUND',
          entity: 'Fulfillment',
          entityId: fulfillmentId,
        };
      }
      throw error;
    }
  }

  // ── Carrier Mutations ──────────────────────────────────────────

  @Roles('admin', 'superadmin')
  @Mutation(() => CreateShipmentPayload)
  async createShipment(
    @Args('input') input: CreateShipmentInput,
  ): Promise<typeof CreateShipmentPayload> {
    const validation = createShipmentSchema.safeParse(input);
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
      const adapter = this.carrierRegistry.get(validation.data.carrier);
      const result = await adapter.createShipment({
        senderRef: validation.data.senderRef ?? '',
        recipientName: validation.data.recipientName,
        recipientPhone: validation.data.recipientPhone,
        cityRecipientRef: validation.data.cityRecipientRef,
        warehouseRecipientRef: validation.data.warehouseRecipientRef,
        weight: validation.data.weight,
        cost: validation.data.cost,
        description: validation.data.description,
        payerType: validation.data.payerType,
      });

      return {
        trackingNumber: result.trackingNumber,
        estimatedDeliveryDate: result.estimatedDeliveryDate,
        cost: result.cost,
      } as typeof CreateShipmentPayload;
    } catch (error) {
      if (error instanceof CarrierError) {
        return {
          message: error.message,
          code: 'NOT_FOUND',
          entity: 'Carrier',
          entityId: validation.data.carrier,
        };
      }
      throw error;
    }
  }
}
