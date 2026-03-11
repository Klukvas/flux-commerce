import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { CouponError } from '../../../common/errors/coupon.error.js';
import type { Coupon } from '@prisma/client';

export interface CreateCouponData {
  readonly discountId: string;
  readonly code: string;
  readonly usageLimit?: number;
  readonly usageLimitPerCustomer?: number;
  readonly isActive?: boolean;
}

@Injectable()
export class CouponsService {
  private readonly logger = new Logger(CouponsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<Coupon[]> {
    return this.prisma.coupon.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async findByCode(code: string): Promise<Coupon | null> {
    return this.prisma.coupon.findUnique({
      where: { code },
    });
  }

  async create(input: CreateCouponData): Promise<Coupon> {
    try {
      const coupon = await this.prisma.coupon.create({
        data: {
          discountId: input.discountId,
          code: input.code,
          usageLimit: input.usageLimit,
          usageLimitPerCustomer: input.usageLimitPerCustomer,
          isActive: input.isActive ?? true,
        },
      });

      this.logger.log(`Created coupon: ${coupon.code}`);
      return coupon;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new CouponError(`Coupon with code "${input.code}" already exists`, 'INVALID');
      }
      throw error;
    }
  }

  async deactivate(id: string): Promise<Coupon | null> {
    const existing = await this.prisma.coupon.findUnique({
      where: { id },
    });
    if (!existing) return null;

    return this.prisma.coupon.update({
      where: { id },
      data: { isActive: false },
    });
  }

  async validateCoupon(code: string, orderAmount?: number, channelId?: string): Promise<Coupon> {
    const coupon = await this.prisma.coupon.findUnique({
      where: { code },
      include: { discount: true },
    });

    if (!coupon) {
      throw new CouponError('Coupon not found', 'INVALID');
    }

    if (!coupon.isActive) {
      throw new CouponError('Coupon is not active', 'INVALID');
    }

    const discount = (
      coupon as unknown as {
        discount: {
          readonly isActive: boolean;
          readonly salesChannelId: string | null;
          readonly startsAt: Date | null;
          readonly endsAt: Date | null;
          readonly minimumOrderAmount: number | null;
          readonly deletedAt: Date | null;
        };
      }
    ).discount;

    if (!discount.isActive || discount.deletedAt !== null) {
      throw new CouponError('Associated discount is not active', 'INVALID');
    }

    // Channel scope check: discount scoped to a channel must match the requesting channel
    if (discount.salesChannelId !== null) {
      if (!channelId || discount.salesChannelId !== channelId) {
        throw new CouponError('Coupon is not available for this channel', 'INVALID');
      }
    }

    const now = new Date();

    if (discount.startsAt && now < discount.startsAt) {
      throw new CouponError('Coupon is not yet active', 'EXPIRED');
    }

    if (discount.endsAt && now > discount.endsAt) {
      throw new CouponError('Coupon has expired', 'EXPIRED');
    }

    if (coupon.usageLimit !== null && coupon.usageCount >= coupon.usageLimit) {
      throw new CouponError('Coupon usage limit has been reached', 'USAGE_LIMIT_REACHED');
    }

    if (
      orderAmount !== undefined &&
      discount.minimumOrderAmount !== null &&
      orderAmount < discount.minimumOrderAmount
    ) {
      throw new CouponError(
        `Minimum order amount of ${discount.minimumOrderAmount} not met`,
        'MINIMUM_NOT_MET',
      );
    }

    return coupon;
  }

  async incrementUsage(id: string): Promise<Coupon> {
    return this.prisma.coupon.update({
      where: { id },
      data: {
        usageCount: { increment: 1 },
      },
    });
  }
}
