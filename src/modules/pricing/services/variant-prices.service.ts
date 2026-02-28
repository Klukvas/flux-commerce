import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../common/database/prisma.service.js';
import type { VariantPrice, Prisma } from '@prisma/client';

export interface SetVariantPriceData {
  readonly variantId: string;
  readonly currencyCode: string;
  readonly amount: number;
  readonly compareAtAmount?: number;
  readonly priceListId?: string;
}

@Injectable()
export class VariantPricesService {
  private readonly logger = new Logger(VariantPricesService.name);

  constructor(private readonly prisma: PrismaService) {}

  async setPrice(input: SetVariantPriceData): Promise<VariantPrice> {
    const priceListId = input.priceListId ?? null;

    const variantPrice = await this.prisma.variantPrice.upsert({
      where: {
        variant_price_unique: {
          variantId: input.variantId,
          currencyCode: input.currencyCode,
          priceListId: priceListId as string,
        },
      },
      update: {
        amount: input.amount,
        compareAtAmount: input.compareAtAmount ?? null,
      },
      create: {
        variantId: input.variantId,
        currencyCode: input.currencyCode,
        amount: input.amount,
        compareAtAmount: input.compareAtAmount,
        priceListId: priceListId,
      },
    });

    this.logger.log(
      `Set price for variant ${input.variantId}: ${input.amount} ${input.currencyCode}`,
    );
    return variantPrice;
  }

  async removePrice(
    variantId: string,
    currencyCode: string,
    priceListId?: string,
  ): Promise<boolean> {
    const resolvedPriceListId = priceListId ?? null;

    const existing = await this.prisma.variantPrice.findUnique({
      where: {
        variant_price_unique: {
          variantId,
          currencyCode,
          priceListId: resolvedPriceListId as string,
        },
      },
    });

    if (!existing) return false;

    await this.prisma.variantPrice.delete({
      where: { id: existing.id },
    });

    this.logger.log(`Removed price for variant ${variantId}: ${currencyCode}`);
    return true;
  }

  async resolvePrice(
    variantId: string,
    priceListId?: string,
    currencyCode?: string,
  ): Promise<VariantPrice | null> {
    const currencyFilter = currencyCode ? { currencyCode } : {};

    // If priceListId provided, try to find price for that list first
    if (priceListId) {
      const listPrice = await this.prisma.variantPrice.findFirst({
        where: {
          variantId,
          priceListId,
          ...currencyFilter,
        },
      });

      if (listPrice) return listPrice;
    }

    // Fallback to default price (priceListId = null)
    return this.prisma.variantPrice.findFirst({
      where: {
        variantId,
        priceListId: null,
        ...currencyFilter,
      },
    });
  }
}
