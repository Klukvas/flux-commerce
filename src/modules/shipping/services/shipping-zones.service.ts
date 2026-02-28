import { Injectable, Logger } from '@nestjs/common';
import type { ShippingZone } from '@prisma/client';
import { PrismaService } from '../../../common/database/prisma.service.js';

export interface CreateShippingZoneData {
  readonly name: string;
  readonly countryCodes: string[];
  readonly stateCodes: string[];
  readonly postalCodePatterns: string[];
}

@Injectable()
export class ShippingZonesService {
  private readonly logger = new Logger(ShippingZonesService.name);

  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<ShippingZone[]> {
    return this.prisma.shippingZone.findMany({ orderBy: { name: 'asc' } });
  }

  async findById(id: string): Promise<ShippingZone | null> {
    return this.prisma.shippingZone.findUnique({ where: { id } });
  }

  async create(data: CreateShippingZoneData): Promise<ShippingZone> {
    const zone = await this.prisma.shippingZone.create({ data });
    this.logger.log(`Created shipping zone "${zone.name}" (${zone.id})`);
    return zone;
  }

  async findMatchingZones(countryCode: string, stateCode?: string): Promise<ShippingZone[]> {
    const zones = await this.prisma.shippingZone.findMany({
      where: {
        countryCodes: { has: countryCode },
      },
    });

    if (!stateCode) return zones;

    return zones.filter(
      (zone) => zone.stateCodes.length === 0 || zone.stateCodes.includes(stateCode),
    );
  }
}
