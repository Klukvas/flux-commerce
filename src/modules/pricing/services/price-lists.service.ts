import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../common/database/prisma.service.js';
import type { PriceList } from '@prisma/client';

export interface CreatePriceListData {
  readonly name: string;
  readonly description?: string;
  readonly currencyCode: string;
  readonly salesChannelId?: string;
  readonly isDefault?: boolean;
  readonly priority?: number;
  readonly startsAt?: Date;
  readonly endsAt?: Date;
}

export interface UpdatePriceListData {
  readonly name?: string;
  readonly description?: string;
  readonly currencyCode?: string;
  readonly isDefault?: boolean;
  readonly priority?: number;
  readonly startsAt?: Date | null;
  readonly endsAt?: Date | null;
}

@Injectable()
export class PriceListsService {
  private readonly logger = new Logger(PriceListsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async findAll(channelId?: string): Promise<PriceList[]> {
    return this.prisma.priceList.findMany({
      where: channelId ? { salesChannelId: channelId } : {},
      orderBy: { priority: 'asc' },
    });
  }

  async findById(id: string): Promise<PriceList | null> {
    return this.prisma.priceList.findUnique({
      where: { id },
    });
  }

  async create(input: CreatePriceListData): Promise<PriceList> {
    const isDefault = input.isDefault ?? false;

    if (isDefault) {
      return this.prisma.$transaction(async (tx) => {
        await tx.priceList.updateMany({
          where: { isDefault: true },
          data: { isDefault: false },
        });

        const priceList = await tx.priceList.create({
          data: {
            name: input.name,
            description: input.description,
            currencyCode: input.currencyCode,
            salesChannelId: input.salesChannelId,
            isDefault: true,
            priority: input.priority ?? 0,
            startsAt: input.startsAt,
            endsAt: input.endsAt,
          },
        });

        this.logger.log(`Created default price list: ${priceList.name}`);
        return priceList;
      });
    }

    const priceList = await this.prisma.priceList.create({
      data: {
        name: input.name,
        description: input.description,
        currencyCode: input.currencyCode,
        salesChannelId: input.salesChannelId,
        isDefault: false,
        priority: input.priority ?? 0,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
      },
    });

    this.logger.log(`Created price list: ${priceList.name}`);
    return priceList;
  }

  async update(id: string, input: UpdatePriceListData): Promise<PriceList | null> {
    const existing = await this.prisma.priceList.findUnique({
      where: { id },
    });
    if (!existing) return null;

    if (input.isDefault === true) {
      return this.prisma.$transaction(async (tx) => {
        await tx.priceList.updateMany({
          where: { isDefault: true, id: { not: id } },
          data: { isDefault: false },
        });

        return tx.priceList.update({
          where: { id },
          data: {
            ...(input.name !== undefined && { name: input.name }),
            ...(input.description !== undefined && { description: input.description }),
            ...(input.currencyCode !== undefined && { currencyCode: input.currencyCode }),
            isDefault: true,
            ...(input.priority !== undefined && { priority: input.priority }),
            ...(input.startsAt !== undefined && { startsAt: input.startsAt }),
            ...(input.endsAt !== undefined && { endsAt: input.endsAt }),
          },
        });
      });
    }

    return this.prisma.priceList.update({
      where: { id },
      data: {
        ...(input.name !== undefined && { name: input.name }),
        ...(input.description !== undefined && { description: input.description }),
        ...(input.currencyCode !== undefined && { currencyCode: input.currencyCode }),
        ...(input.isDefault !== undefined && { isDefault: input.isDefault }),
        ...(input.priority !== undefined && { priority: input.priority }),
        ...(input.startsAt !== undefined && { startsAt: input.startsAt }),
        ...(input.endsAt !== undefined && { endsAt: input.endsAt }),
      },
    });
  }

  async delete(id: string): Promise<boolean> {
    const existing = await this.prisma.priceList.findUnique({
      where: { id },
    });
    if (!existing) return false;

    await this.prisma.priceList.delete({
      where: { id },
    });

    this.logger.log(`Deleted price list: ${existing.name}`);
    return true;
  }
}
