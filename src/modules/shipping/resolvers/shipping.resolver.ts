import { Resolver, Query, Mutation, Args, Int } from '@nestjs/graphql';
import { FulfillmentStatus } from '@prisma/client';
import { z } from 'zod';
import { Public } from '../../../common/decorators/public.decorator.js';
import { Roles } from '../../../common/decorators/roles.decorator.js';
import { ShippingZoneModel } from '../models/shipping-zone.model.js';
import { ShippingMethodModel } from '../models/shipping-method.model.js';
import { ShippingRateModel } from '../models/shipping-rate.model.js';
import { ShippingMethodQuote } from '../models/shipping-method-quote.model.js';
import '../models/shipping-enums.js';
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
import { ShippingZonesService } from '../services/shipping-zones.service.js';
import { ShippingMethodsService } from '../services/shipping-methods.service.js';
import { ShippingRatesService } from '../services/shipping-rates.service.js';
import { FulfillmentsService, FulfillmentError } from '../services/fulfillments.service.js';

const availableShippingMethodsSchema = z.object({
  countryCode: z.string().length(2),
  currencyCode: z.string().length(3),
  subtotal: z.number().int().nonnegative(),
  stateCode: z.string().optional(),
});

@Resolver()
export class ShippingResolver {
  constructor(
    private readonly zones: ShippingZonesService,
    private readonly methods: ShippingMethodsService,
    private readonly rates: ShippingRatesService,
    private readonly fulfillments: FulfillmentsService,
  ) {}

  // ── Queries ──────────────────────────────────────────────────

  @Public()
  @Query(() => [ShippingMethodQuote])
  async availableShippingMethods(
    @Args('countryCode') countryCode: string,
    @Args('subtotal', { type: () => Int }) subtotal: number,
    @Args('currencyCode') currencyCode: string,
    @Args('stateCode', { nullable: true }) stateCode?: string,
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
  async shippingRates(): Promise<ShippingRateModel[]> {
    return this.rates.findAll() as Promise<ShippingRateModel[]>;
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
}
