import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { PricingError } from './currencies.service.js';
import type { TaxCategory, TaxZone, TaxRate } from '@prisma/client';

export interface CreateTaxCategoryData {
  readonly name: string;
  readonly description?: string;
  readonly isDefault?: boolean;
}

export interface CreateTaxZoneData {
  readonly name: string;
  readonly countryCodes: readonly string[];
  readonly stateCodes?: readonly string[];
  readonly postalCodePattern?: string;
}

export interface CreateTaxRateData {
  readonly taxCategoryId: string;
  readonly taxZoneId: string;
  readonly name: string;
  readonly rate: number;
  readonly isCompound?: boolean;
  readonly priority?: number;
}

export interface TaxCalculationResult {
  readonly taxAmount: number;
  readonly rates: readonly {
    readonly name: string;
    readonly rate: number;
    readonly amount: number;
  }[];
}

@Injectable()
export class TaxService {
  private readonly logger = new Logger(TaxService.name);

  constructor(private readonly prisma: PrismaService) {}

  // ── Tax Categories ────────────────────────────────────────

  async findAllCategories(): Promise<TaxCategory[]> {
    return this.prisma.taxCategory.findMany({
      orderBy: { name: 'asc' },
    });
  }

  async createCategory(input: CreateTaxCategoryData): Promise<TaxCategory> {
    try {
      const category = await this.prisma.taxCategory.create({
        data: {
          name: input.name,
          description: input.description,
          isDefault: input.isDefault ?? false,
        },
      });

      this.logger.log(`Created tax category: ${category.name}`);
      return category;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new PricingError(`Tax category with name "${input.name}" already exists`);
      }
      throw error;
    }
  }

  // ── Tax Zones ─────────────────────────────────────────────

  async findAllZones(): Promise<TaxZone[]> {
    return this.prisma.taxZone.findMany({
      orderBy: { name: 'asc' },
    });
  }

  async createZone(input: CreateTaxZoneData): Promise<TaxZone> {
    const zone = await this.prisma.taxZone.create({
      data: {
        name: input.name,
        countryCodes: [...input.countryCodes],
        stateCodes: input.stateCodes ? [...input.stateCodes] : [],
        postalCodePattern: input.postalCodePattern,
      },
    });

    this.logger.log(`Created tax zone: ${zone.name}`);
    return zone;
  }

  // ── Tax Rates ─────────────────────────────────────────────

  async findAllRates(): Promise<TaxRate[]> {
    return this.prisma.taxRate.findMany({
      orderBy: { priority: 'asc' },
    });
  }

  async createRate(input: CreateTaxRateData): Promise<TaxRate> {
    try {
      const rate = await this.prisma.taxRate.create({
        data: {
          taxCategoryId: input.taxCategoryId,
          taxZoneId: input.taxZoneId,
          name: input.name,
          rate: input.rate,
          isCompound: input.isCompound ?? false,
          priority: input.priority ?? 0,
        },
      });

      this.logger.log(`Created tax rate: ${rate.name} (${rate.rate})`);
      return rate;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new PricingError(
          'A tax rate already exists for this category and zone combination',
        );
      }
      throw error;
    }
  }

  // ── Tax Calculation ───────────────────────────────────────

  async calculateTax(
    taxCategoryId: string,
    countryCode: string,
    stateCode: string | undefined,
    amount: number,
  ): Promise<TaxCalculationResult> {
    // Find matching tax zones
    const allZones = await this.prisma.taxZone.findMany({
      where: {
        countryCodes: { has: countryCode },
      },
    });

    // Filter zones where stateCodes is empty or contains the stateCode
    const matchedZones = allZones.filter((zone) => {
      if (zone.stateCodes.length === 0) return true;
      if (stateCode && zone.stateCodes.includes(stateCode)) return true;
      return false;
    });

    if (matchedZones.length === 0) {
      return { taxAmount: 0, rates: [] };
    }

    const zoneIds = matchedZones.map((z) => z.id);

    // Get rates for matched zones and the tax category
    const taxRates = await this.prisma.taxRate.findMany({
      where: {
        taxCategoryId,
        taxZoneId: { in: zoneIds },
      },
      orderBy: { priority: 'asc' },
    });

    if (taxRates.length === 0) {
      return { taxAmount: 0, rates: [] };
    }

    // Separate non-compound and compound rates
    const nonCompoundRates = taxRates.filter((r) => !r.isCompound);
    const compoundRates = taxRates.filter((r) => r.isCompound);

    // Apply non-compound rates first (all applied to the base amount)
    const nonCompoundResults = nonCompoundRates.map((r) => {
      const rateValue = Number(r.rate);
      return {
        name: r.name,
        rate: rateValue,
        amount: Math.round(amount * rateValue),
      };
    });

    const nonCompoundTax = nonCompoundResults.reduce((sum, r) => sum + r.amount, 0);

    // Apply compound rates on subtotal + non-compound tax
    const compoundBase = amount + nonCompoundTax;
    const compoundResults = compoundRates.map((r) => {
      const rateValue = Number(r.rate);
      return {
        name: r.name,
        rate: rateValue,
        amount: Math.round(compoundBase * rateValue),
      };
    });

    const compoundTax = compoundResults.reduce((sum, r) => sum + r.amount, 0);

    return {
      taxAmount: nonCompoundTax + compoundTax,
      rates: [...nonCompoundResults, ...compoundResults],
    };
  }
}
