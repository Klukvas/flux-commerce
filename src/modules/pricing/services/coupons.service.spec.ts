import { CouponsService } from './coupons.service';
import { PrismaService } from '../../../common/database/prisma.service';
import { CouponError } from '../../../common/errors/coupon.error';
import { Prisma } from '@prisma/client';

describe('CouponsService', () => {
  let service: CouponsService;
  let prisma: jest.Mocked<PrismaService>;

  const mockCoupon = {
    id: 'coupon-1',
    discountId: 'discount-1',
    code: 'SAVE20',
    usageLimit: 100,
    usageCount: 0,
    usageLimitPerCustomer: 1,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockDiscount = {
    isActive: true,
    salesChannelId: null as string | null,
    startsAt: null as Date | null,
    endsAt: null as Date | null,
    minimumOrderAmount: null as number | null,
    deletedAt: null as Date | null,
  };

  beforeEach(() => {
    prisma = {
      coupon: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
    } as unknown as jest.Mocked<PrismaService>;

    service = new CouponsService(prisma);
  });

  describe('findAll', () => {
    it('should return all coupons ordered by createdAt desc', async () => {
      (prisma.coupon.findMany as jest.Mock).mockResolvedValue([mockCoupon]);

      const result = await service.findAll();
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual(mockCoupon);
      expect(prisma.coupon.findMany).toHaveBeenCalledWith({
        orderBy: { createdAt: 'desc' },
      });
    });

    it('should return empty array when no coupons exist', async () => {
      (prisma.coupon.findMany as jest.Mock).mockResolvedValue([]);

      const result = await service.findAll();
      expect(result).toHaveLength(0);
    });
  });

  describe('create', () => {
    it('should create a new coupon', async () => {
      (prisma.coupon.create as jest.Mock).mockResolvedValue(mockCoupon);

      const result = await service.create({
        discountId: 'discount-1',
        code: 'SAVE20',
        usageLimit: 100,
        usageLimitPerCustomer: 1,
      });

      expect(result).toEqual(mockCoupon);
      expect(prisma.coupon.create).toHaveBeenCalledWith({
        data: {
          discountId: 'discount-1',
          code: 'SAVE20',
          usageLimit: 100,
          usageLimitPerCustomer: 1,
          isActive: true,
        },
      });
    });

    it('should default isActive to true when not provided', async () => {
      (prisma.coupon.create as jest.Mock).mockResolvedValue(mockCoupon);

      await service.create({
        discountId: 'discount-1',
        code: 'SAVE20',
      });

      expect(prisma.coupon.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ isActive: true }),
        }),
      );
    });

    it('should throw CouponError on duplicate code (P2002)', async () => {
      const prismaError = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: '5.0.0',
      });
      (prisma.coupon.create as jest.Mock).mockRejectedValue(prismaError);

      await expect(service.create({ discountId: 'discount-1', code: 'SAVE20' })).rejects.toThrow(
        CouponError,
      );

      await expect(service.create({ discountId: 'discount-1', code: 'SAVE20' })).rejects.toThrow(
        'Coupon with code "SAVE20" already exists',
      );
    });

    it('should re-throw non-P2002 errors', async () => {
      const genericError = new Error('Connection failed');
      (prisma.coupon.create as jest.Mock).mockRejectedValue(genericError);

      await expect(service.create({ discountId: 'discount-1', code: 'SAVE20' })).rejects.toThrow(
        'Connection failed',
      );
    });
  });

  describe('deactivate', () => {
    it('should deactivate an existing coupon', async () => {
      const deactivated = { ...mockCoupon, isActive: false };
      (prisma.coupon.findUnique as jest.Mock).mockResolvedValue(mockCoupon);
      (prisma.coupon.update as jest.Mock).mockResolvedValue(deactivated);

      const result = await service.deactivate('coupon-1');
      expect(result).toEqual(deactivated);
      expect(result?.isActive).toBe(false);
      expect(prisma.coupon.update).toHaveBeenCalledWith({
        where: { id: 'coupon-1' },
        data: { isActive: false },
      });
    });

    it('should return null when coupon does not exist', async () => {
      (prisma.coupon.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await service.deactivate('missing');
      expect(result).toBeNull();
      expect(prisma.coupon.update).not.toHaveBeenCalled();
    });
  });

  describe('validateCoupon', () => {
    it('should return valid coupon when all conditions are met', async () => {
      const couponWithDiscount = { ...mockCoupon, discount: { ...mockDiscount } };
      (prisma.coupon.findUnique as jest.Mock).mockResolvedValue(couponWithDiscount);

      const result = await service.validateCoupon('SAVE20');
      expect(result).toEqual(couponWithDiscount);
    });

    it('should throw INVALID when coupon not found', async () => {
      (prisma.coupon.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(service.validateCoupon('INVALID_CODE')).rejects.toThrow(CouponError);
      await expect(service.validateCoupon('INVALID_CODE')).rejects.toThrow('Coupon not found');
    });

    it('should throw INVALID when coupon is inactive', async () => {
      const inactiveCoupon = {
        ...mockCoupon,
        isActive: false,
        discount: { ...mockDiscount },
      };
      (prisma.coupon.findUnique as jest.Mock).mockResolvedValue(inactiveCoupon);

      await expect(service.validateCoupon('SAVE20')).rejects.toThrow('Coupon is not active');
    });

    it('should throw INVALID when discount is inactive', async () => {
      const couponWithInactiveDiscount = {
        ...mockCoupon,
        discount: { ...mockDiscount, isActive: false },
      };
      (prisma.coupon.findUnique as jest.Mock).mockResolvedValue(couponWithInactiveDiscount);

      await expect(service.validateCoupon('SAVE20')).rejects.toThrow(
        'Associated discount is not active',
      );
    });

    it('should throw INVALID when discount is soft-deleted', async () => {
      const couponWithDeletedDiscount = {
        ...mockCoupon,
        discount: { ...mockDiscount, deletedAt: new Date() },
      };
      (prisma.coupon.findUnique as jest.Mock).mockResolvedValue(couponWithDeletedDiscount);

      await expect(service.validateCoupon('SAVE20')).rejects.toThrow(
        'Associated discount is not active',
      );
    });

    it('should throw EXPIRED when coupon has not yet started', async () => {
      const futureStart = new Date();
      futureStart.setFullYear(futureStart.getFullYear() + 1);

      const couponNotYetActive = {
        ...mockCoupon,
        discount: { ...mockDiscount, startsAt: futureStart },
      };
      (prisma.coupon.findUnique as jest.Mock).mockResolvedValue(couponNotYetActive);

      await expect(service.validateCoupon('SAVE20')).rejects.toThrow('Coupon is not yet active');
    });

    it('should throw EXPIRED when coupon has expired', async () => {
      const pastEnd = new Date();
      pastEnd.setFullYear(pastEnd.getFullYear() - 1);

      const expiredCoupon = {
        ...mockCoupon,
        discount: { ...mockDiscount, endsAt: pastEnd },
      };
      (prisma.coupon.findUnique as jest.Mock).mockResolvedValue(expiredCoupon);

      await expect(service.validateCoupon('SAVE20')).rejects.toThrow('Coupon has expired');
    });

    it('should throw USAGE_LIMIT_REACHED when usage limit is reached', async () => {
      const maxedCoupon = {
        ...mockCoupon,
        usageLimit: 10,
        usageCount: 10,
        discount: { ...mockDiscount },
      };
      (prisma.coupon.findUnique as jest.Mock).mockResolvedValue(maxedCoupon);

      await expect(service.validateCoupon('SAVE20')).rejects.toThrow(
        'Coupon usage limit has been reached',
      );
    });

    it('should throw MINIMUM_NOT_MET when order amount is too low', async () => {
      const couponWithMinimum = {
        ...mockCoupon,
        discount: { ...mockDiscount, minimumOrderAmount: 5000 },
      };
      (prisma.coupon.findUnique as jest.Mock).mockResolvedValue(couponWithMinimum);

      await expect(service.validateCoupon('SAVE20', 2000)).rejects.toThrow(
        'Minimum order amount of 5000 not met',
      );
    });

    it('should pass validation when order amount meets minimum', async () => {
      const couponWithMinimum = {
        ...mockCoupon,
        discount: { ...mockDiscount, minimumOrderAmount: 5000 },
      };
      (prisma.coupon.findUnique as jest.Mock).mockResolvedValue(couponWithMinimum);

      const result = await service.validateCoupon('SAVE20', 6000);
      expect(result).toEqual(couponWithMinimum);
    });

    it('should skip minimum check when orderAmount is not provided', async () => {
      const couponWithMinimum = {
        ...mockCoupon,
        discount: { ...mockDiscount, minimumOrderAmount: 5000 },
      };
      (prisma.coupon.findUnique as jest.Mock).mockResolvedValue(couponWithMinimum);

      const result = await service.validateCoupon('SAVE20');
      expect(result).toEqual(couponWithMinimum);
    });

    it('should reject coupon when discount belongs to different channel', async () => {
      const couponWithChannelDiscount = {
        ...mockCoupon,
        discount: { ...mockDiscount, salesChannelId: 'ch-A' },
      };
      (prisma.coupon.findUnique as jest.Mock).mockResolvedValue(couponWithChannelDiscount);

      await expect(service.validateCoupon('SAVE20', undefined, 'ch-B')).rejects.toThrow(
        CouponError,
      );
      await expect(service.validateCoupon('SAVE20', undefined, 'ch-B')).rejects.toThrow(
        'Coupon is not available for this channel',
      );
    });

    it('should accept coupon when discount belongs to same channel', async () => {
      const couponWithChannelDiscount = {
        ...mockCoupon,
        discount: { ...mockDiscount, salesChannelId: 'ch-A' },
      };
      (prisma.coupon.findUnique as jest.Mock).mockResolvedValue(couponWithChannelDiscount);

      const result = await service.validateCoupon('SAVE20', undefined, 'ch-A');
      expect(result).toEqual(couponWithChannelDiscount);
    });

    it('should accept coupon when discount is global (null salesChannelId)', async () => {
      const globalCoupon = {
        ...mockCoupon,
        discount: { ...mockDiscount, salesChannelId: null },
      };
      (prisma.coupon.findUnique as jest.Mock).mockResolvedValue(globalCoupon);

      const result = await service.validateCoupon('SAVE20', undefined, 'ch-B');
      expect(result).toEqual(globalCoupon);
    });

    it('should reject coupon when discount is channel-scoped but no channelId provided', async () => {
      const channelScopedCoupon = {
        ...mockCoupon,
        discount: { ...mockDiscount, salesChannelId: 'ch-A' },
      };
      (prisma.coupon.findUnique as jest.Mock).mockResolvedValue(channelScopedCoupon);

      await expect(service.validateCoupon('SAVE20')).rejects.toThrow(CouponError);
      await expect(service.validateCoupon('SAVE20')).rejects.toThrow(
        'Coupon is not available for this channel',
      );
    });

    it('should reject coupon when discount salesChannelId is non-null but channelId undefined', async () => {
      const channelScopedCoupon = {
        ...mockCoupon,
        discount: { ...mockDiscount, salesChannelId: 'ch-A' },
      };
      (prisma.coupon.findUnique as jest.Mock).mockResolvedValue(channelScopedCoupon);

      // Passing undefined explicitly should fail-closed (blocked) because
      // discount.salesChannelId is non-null and no matching channelId was provided
      await expect(service.validateCoupon('SAVE20', 5000, undefined)).rejects.toThrow(CouponError);
    });
  });

  describe('incrementUsage', () => {
    it('should increment the usage count by 1', async () => {
      const incremented = { ...mockCoupon, usageCount: 1 };
      (prisma.coupon.update as jest.Mock).mockResolvedValue(incremented);

      const result = await service.incrementUsage('coupon-1');
      expect(result).toEqual(incremented);
      expect(prisma.coupon.update).toHaveBeenCalledWith({
        where: { id: 'coupon-1' },
        data: { usageCount: { increment: 1 } },
      });
    });
  });
});
