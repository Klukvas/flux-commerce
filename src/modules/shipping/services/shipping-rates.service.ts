import { Injectable, Logger } from '@nestjs/common';
import type { ShippingRate } from '@prisma/client';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { BusinessError } from '../../../common/errors/business.error.js';
import { ShippingZonesService } from './shipping-zones.service.js';

export class ShippingRateError extends BusinessError {
  readonly code = 'SHIPPING_RATE_ERROR';
}

export interface CreateShippingRateData {
  readonly shippingMethodId: string;
  readonly shippingZoneId: string;
  readonly minOrderAmount?: number;
  readonly maxOrderAmount?: number;
  readonly price: number;
  readonly currencyCode: string;
}

export interface ShippingMethodQuoteData {
  readonly shippingMethodId: string;
  readonly name: string;
  readonly description: string | null;
  readonly carrier: string | null;
  readonly price: number;
  readonly currencyCode: string;
  readonly minDeliveryDays: number | null;
  readonly maxDeliveryDays: number | null;
}

@Injectable()
export class ShippingRatesService {
  private readonly logger = new Logger(ShippingRatesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly zonesService: ShippingZonesService,
  ) {}

  async findAll(channelId?: string): Promise<ShippingRate[]> {
    const channelFilter = channelId
      ? { shippingMethod: { salesChannels: { some: { salesChannelId: channelId } } } }
      : {};
    return this.prisma.shippingRate.findMany({
      where: channelFilter,
      include: { shippingMethod: true, shippingZone: true },
    });
  }

  async create(data: CreateShippingRateData): Promise<ShippingRate> {
    const [method, zone] = await Promise.all([
      this.prisma.shippingMethod.findUnique({ where: { id: data.shippingMethodId } }),
      this.prisma.shippingZone.findUnique({ where: { id: data.shippingZoneId } }),
    ]);

    if (!method) {
      throw new ShippingRateError(`Shipping method ${data.shippingMethodId} not found`);
    }
    if (!zone) {
      throw new ShippingRateError(`Shipping zone ${data.shippingZoneId} not found`);
    }

    const rate = await this.prisma.shippingRate.create({ data });
    this.logger.log(`Created shipping rate (${rate.id}) for method ${data.shippingMethodId}`);
    return rate;
  }

  async getAvailableRates(
    countryCode: string,
    stateCode: string | undefined,
    subtotal: number,
    currencyCode: string,
    channelId?: string,
  ): Promise<ShippingMethodQuoteData[]> {
    const matchingZones = await this.zonesService.findMatchingZones(countryCode, stateCode);

    if (matchingZones.length === 0) return [];

    const zoneIds = matchingZones.map((z) => z.id);

    const channelFilter = channelId
      ? {
          shippingMethod: {
            isActive: true,
            salesChannels: { some: { salesChannelId: channelId } },
          },
        }
      : { shippingMethod: { isActive: true } };

    const rates = await this.prisma.shippingRate.findMany({
      where: {
        shippingZoneId: { in: zoneIds },
        currencyCode,
        ...channelFilter,
        OR: [{ minOrderAmount: null }, { minOrderAmount: { lte: subtotal } }],
      },
      include: { shippingMethod: true },
    });

    const filtered = rates.filter(
      (rate) => rate.maxOrderAmount == null || rate.maxOrderAmount >= subtotal,
    );

    const bestByMethod = new Map<string, (typeof filtered)[number]>();
    for (const rate of filtered) {
      const existing = bestByMethod.get(rate.shippingMethodId);
      if (!existing || rate.price < existing.price) {
        bestByMethod.set(rate.shippingMethodId, rate);
      }
    }

    return Array.from(bestByMethod.values()).map((rate) => ({
      shippingMethodId: rate.shippingMethod.id,
      name: rate.shippingMethod.name,
      description: rate.shippingMethod.description,
      carrier: rate.shippingMethod.carrier,
      price: rate.price,
      currencyCode: rate.currencyCode,
      minDeliveryDays: rate.shippingMethod.minDeliveryDays,
      maxDeliveryDays: rate.shippingMethod.maxDeliveryDays,
    }));
  }
}
