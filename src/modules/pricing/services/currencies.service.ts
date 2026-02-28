import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { BusinessError } from '../../../common/errors/business.error.js';
import type { Currency } from '@prisma/client';

export interface CreateCurrencyData {
  readonly code: string;
  readonly name: string;
  readonly symbol: string;
  readonly decimalPlaces: number;
}

export interface UpdateCurrencyData {
  readonly name?: string;
  readonly symbol?: string;
  readonly decimalPlaces?: number;
  readonly isActive?: boolean;
}

export class PricingError extends BusinessError {
  readonly code = 'PRICING_ERROR';
}

@Injectable()
export class CurrenciesService {
  private readonly logger = new Logger(CurrenciesService.name);

  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<Currency[]> {
    return this.prisma.currency.findMany({
      orderBy: { code: 'asc' },
    });
  }

  async findByCode(code: string): Promise<Currency | null> {
    return this.prisma.currency.findUnique({
      where: { code },
    });
  }

  async create(input: CreateCurrencyData): Promise<Currency> {
    try {
      const currency = await this.prisma.currency.create({
        data: {
          code: input.code,
          name: input.name,
          symbol: input.symbol,
          decimalPlaces: input.decimalPlaces,
        },
      });

      this.logger.log(`Created currency: ${currency.code} (${currency.name})`);
      return currency;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new PricingError(`Currency with code "${input.code}" already exists`);
      }
      throw error;
    }
  }

  async update(code: string, input: UpdateCurrencyData): Promise<Currency | null> {
    const existing = await this.prisma.currency.findUnique({
      where: { code },
    });
    if (!existing) return null;

    return this.prisma.currency.update({
      where: { code },
      data: {
        ...(input.name !== undefined && { name: input.name }),
        ...(input.symbol !== undefined && { symbol: input.symbol }),
        ...(input.decimalPlaces !== undefined && { decimalPlaces: input.decimalPlaces }),
        ...(input.isActive !== undefined && { isActive: input.isActive }),
      },
    });
  }

  async delete(code: string): Promise<boolean> {
    const existing = await this.prisma.currency.findUnique({
      where: { code },
    });
    if (!existing) return false;

    await this.prisma.currency.delete({
      where: { code },
    });

    this.logger.log(`Deleted currency: ${code}`);
    return true;
  }
}
