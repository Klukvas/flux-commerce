import { DiscountsService } from './discounts.service';
import { PrismaService } from '../../../common/database/prisma.service';

describe('DiscountsService', () => {
  let service: DiscountsService;
  let prisma: jest.Mocked<PrismaService>;

  const mockDiscount = {
    id: 'disc-1',
    name: '20% Off',
    type: 'PERCENTAGE' as const,
    value: 20,
    scope: 'ORDER' as const,
    minimumOrderAmount: null,
    maximumDiscountAmount: null,
    startsAt: null,
    endsAt: null,
    isActive: true,
    metadata: null,
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    prisma = {
      discount: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
    } as unknown as jest.Mocked<PrismaService>;

    service = new DiscountsService(prisma);
  });

  describe('findAll', () => {
    it('should return active non-deleted discounts by default', async () => {
      (prisma.discount.findMany as jest.Mock).mockResolvedValue([mockDiscount]);

      const result = await service.findAll();
      expect(result).toHaveLength(1);
      expect(prisma.discount.findMany).toHaveBeenCalledWith({
        where: { deletedAt: null, isActive: true },
        orderBy: { createdAt: 'desc' },
      });
    });

    it('should include inactive discounts when flag is set', async () => {
      (prisma.discount.findMany as jest.Mock).mockResolvedValue([mockDiscount]);

      await service.findAll(true);
      expect(prisma.discount.findMany).toHaveBeenCalledWith({
        where: { deletedAt: null },
        orderBy: { createdAt: 'desc' },
      });
    });

    it('should return empty array when no discounts exist', async () => {
      (prisma.discount.findMany as jest.Mock).mockResolvedValue([]);

      const result = await service.findAll();
      expect(result).toHaveLength(0);
    });
  });

  describe('findById', () => {
    it('should return discount by id excluding soft-deleted', async () => {
      (prisma.discount.findFirst as jest.Mock).mockResolvedValue(mockDiscount);

      const result = await service.findById('disc-1');
      expect(result).toEqual(mockDiscount);
      expect(prisma.discount.findFirst).toHaveBeenCalledWith({
        where: { id: 'disc-1', deletedAt: null },
      });
    });

    it('should return null when discount not found', async () => {
      (prisma.discount.findFirst as jest.Mock).mockResolvedValue(null);

      const result = await service.findById('missing');
      expect(result).toBeNull();
    });
  });

  describe('create', () => {
    it('should create a new discount with defaults', async () => {
      (prisma.discount.create as jest.Mock).mockResolvedValue(mockDiscount);

      const result = await service.create({
        name: '20% Off',
        type: 'PERCENTAGE',
        value: 20,
      });

      expect(result).toEqual(mockDiscount);
      expect(prisma.discount.create).toHaveBeenCalledWith({
        data: {
          name: '20% Off',
          type: 'PERCENTAGE',
          value: 20,
          scope: 'ORDER',
          minimumOrderAmount: undefined,
          maximumDiscountAmount: undefined,
          startsAt: undefined,
          endsAt: undefined,
          isActive: true,
          metadata: undefined,
        },
      });
    });

    it('should create a discount with all fields specified', async () => {
      const startsAt = new Date('2026-01-01');
      const endsAt = new Date('2026-12-31');
      const fullDiscount = {
        ...mockDiscount,
        scope: 'PRODUCT' as const,
        minimumOrderAmount: 1000,
        maximumDiscountAmount: 5000,
        startsAt,
        endsAt,
        metadata: { campaign: 'winter' },
      };
      (prisma.discount.create as jest.Mock).mockResolvedValue(fullDiscount);

      const result = await service.create({
        name: '20% Off',
        type: 'PERCENTAGE',
        value: 20,
        scope: 'PRODUCT',
        minimumOrderAmount: 1000,
        maximumDiscountAmount: 5000,
        startsAt,
        endsAt,
        isActive: true,
        metadata: { campaign: 'winter' },
      });

      expect(result).toEqual(fullDiscount);
    });
  });

  describe('update', () => {
    it('should update an existing discount', async () => {
      const updated = { ...mockDiscount, name: 'Updated Discount' };
      (prisma.discount.findFirst as jest.Mock).mockResolvedValue(mockDiscount);
      (prisma.discount.update as jest.Mock).mockResolvedValue(updated);

      const result = await service.update('disc-1', { name: 'Updated Discount' });
      expect(result).toEqual(updated);
      expect(prisma.discount.update).toHaveBeenCalledWith({
        where: { id: 'disc-1' },
        data: { name: 'Updated Discount' },
      });
    });

    it('should return null when discount does not exist', async () => {
      (prisma.discount.findFirst as jest.Mock).mockResolvedValue(null);

      const result = await service.update('missing', { name: 'test' });
      expect(result).toBeNull();
      expect(prisma.discount.update).not.toHaveBeenCalled();
    });

    it('should return null when discount is soft-deleted', async () => {
      (prisma.discount.findFirst as jest.Mock).mockResolvedValue(null);

      const result = await service.update('disc-1', { name: 'test' });
      expect(result).toBeNull();
    });

    it('should only include provided fields in update data', async () => {
      (prisma.discount.findFirst as jest.Mock).mockResolvedValue(mockDiscount);
      (prisma.discount.update as jest.Mock).mockResolvedValue({
        ...mockDiscount,
        isActive: false,
        value: 30,
      });

      await service.update('disc-1', { isActive: false, value: 30 });
      expect(prisma.discount.update).toHaveBeenCalledWith({
        where: { id: 'disc-1' },
        data: { isActive: false, value: 30 },
      });
    });
  });

  describe('delete', () => {
    it('should soft-delete an existing discount', async () => {
      (prisma.discount.findFirst as jest.Mock).mockResolvedValue(mockDiscount);
      (prisma.discount.update as jest.Mock).mockResolvedValue({
        ...mockDiscount,
        deletedAt: new Date(),
      });

      const result = await service.delete('disc-1');
      expect(result).toBe(true);
      expect(prisma.discount.update).toHaveBeenCalledWith({
        where: { id: 'disc-1' },
        data: { deletedAt: expect.any(Date) },
      });
    });

    it('should return false when discount does not exist', async () => {
      (prisma.discount.findFirst as jest.Mock).mockResolvedValue(null);

      const result = await service.delete('missing');
      expect(result).toBe(false);
      expect(prisma.discount.update).not.toHaveBeenCalled();
    });

    it('should return false when discount is already soft-deleted', async () => {
      (prisma.discount.findFirst as jest.Mock).mockResolvedValue(null);

      const result = await service.delete('disc-1');
      expect(result).toBe(false);
    });
  });
});
