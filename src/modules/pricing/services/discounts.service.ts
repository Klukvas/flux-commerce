import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../common/database/prisma.service.js';
import type { Discount } from '@prisma/client';

export interface CreateDiscountData {
  readonly name: string;
  readonly type: 'PERCENTAGE' | 'FIXED_AMOUNT' | 'FREE_SHIPPING';
  readonly value: number;
  readonly scope?: 'ORDER' | 'PRODUCT' | 'SHIPPING';
  readonly salesChannelId?: string;
  readonly minimumOrderAmount?: number;
  readonly maximumDiscountAmount?: number;
  readonly startsAt?: Date;
  readonly endsAt?: Date;
  readonly isActive?: boolean;
  readonly metadata?: unknown;
}

export interface UpdateDiscountData {
  readonly name?: string;
  readonly type?: 'PERCENTAGE' | 'FIXED_AMOUNT' | 'FREE_SHIPPING';
  readonly value?: number;
  readonly scope?: 'ORDER' | 'PRODUCT' | 'SHIPPING';
  readonly minimumOrderAmount?: number | null;
  readonly maximumDiscountAmount?: number | null;
  readonly startsAt?: Date | null;
  readonly endsAt?: Date | null;
  readonly isActive?: boolean;
  readonly metadata?: unknown;
}

@Injectable()
export class DiscountsService {
  private readonly logger = new Logger(DiscountsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async findAll(includeInactive?: boolean, channelId?: string): Promise<Discount[]> {
    return this.prisma.discount.findMany({
      where: {
        deletedAt: null,
        ...(includeInactive ? {} : { isActive: true }),
        ...(channelId ? { OR: [{ salesChannelId: channelId }, { salesChannelId: null }] } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findById(id: string): Promise<Discount | null> {
    return this.prisma.discount.findFirst({
      where: { id, deletedAt: null },
    });
  }

  async create(input: CreateDiscountData): Promise<Discount> {
    const discount = await this.prisma.discount.create({
      data: {
        name: input.name,
        type: input.type,
        value: input.value,
        scope: input.scope ?? 'ORDER',
        salesChannelId: input.salesChannelId,
        minimumOrderAmount: input.minimumOrderAmount,
        maximumDiscountAmount: input.maximumDiscountAmount,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        isActive: input.isActive ?? true,
        metadata: input.metadata as never,
      },
    });

    this.logger.log(`Created discount: ${discount.name} (${discount.type})`);
    return discount;
  }

  async update(id: string, input: UpdateDiscountData): Promise<Discount | null> {
    const existing = await this.prisma.discount.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) return null;

    return this.prisma.discount.update({
      where: { id },
      data: {
        ...(input.name !== undefined && { name: input.name }),
        ...(input.type !== undefined && { type: input.type }),
        ...(input.value !== undefined && { value: input.value }),
        ...(input.scope !== undefined && { scope: input.scope }),
        ...(input.minimumOrderAmount !== undefined && {
          minimumOrderAmount: input.minimumOrderAmount,
        }),
        ...(input.maximumDiscountAmount !== undefined && {
          maximumDiscountAmount: input.maximumDiscountAmount,
        }),
        ...(input.startsAt !== undefined && { startsAt: input.startsAt }),
        ...(input.endsAt !== undefined && { endsAt: input.endsAt }),
        ...(input.isActive !== undefined && { isActive: input.isActive }),
        ...(input.metadata !== undefined && { metadata: input.metadata as never }),
      },
    });
  }

  async delete(id: string): Promise<boolean> {
    const existing = await this.prisma.discount.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) return false;

    await this.prisma.discount.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    this.logger.log(`Soft-deleted discount: ${existing.name}`);
    return true;
  }
}
