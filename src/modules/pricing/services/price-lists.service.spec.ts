import { PriceListsService } from './price-lists.service';
import { PrismaService } from '../../../common/database/prisma.service';

describe('PriceListsService', () => {
  let service: PriceListsService;
  let prisma: jest.Mocked<PrismaService>;

  const mockPriceList = {
    id: 'pl-1',
    name: 'Default',
    description: 'Default price list',
    currencyCode: 'USD',
    isDefault: true,
    priority: 0,
    startsAt: null,
    endsAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    prisma = {
      priceList: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
        delete: jest.fn(),
      },
      $transaction: jest.fn(),
    } as unknown as jest.Mocked<PrismaService>;

    service = new PriceListsService(prisma);
  });

  describe('findAll', () => {
    it('should return all price lists ordered by priority', async () => {
      const priceLists = [mockPriceList];
      (prisma.priceList.findMany as jest.Mock).mockResolvedValue(priceLists);

      const result = await service.findAll();

      expect(result).toEqual(priceLists);
      expect(prisma.priceList.findMany).toHaveBeenCalledWith({
        orderBy: { priority: 'asc' },
        where: {},
      });
    });
  });

  describe('findById', () => {
    it('should return a price list by ID', async () => {
      (prisma.priceList.findUnique as jest.Mock).mockResolvedValue(mockPriceList);

      const result = await service.findById('pl-1');

      expect(result).toEqual(mockPriceList);
      expect(prisma.priceList.findUnique).toHaveBeenCalledWith({ where: { id: 'pl-1' } });
    });

    it('should return null when price list is not found', async () => {
      (prisma.priceList.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await service.findById('nonexistent');

      expect(result).toBeNull();
    });
  });

  describe('create', () => {
    it('should create a non-default price list without transaction', async () => {
      const input = {
        name: 'VIP Prices',
        currencyCode: 'USD',
      };
      const created = { id: 'pl-2', ...input, isDefault: false, priority: 0 };
      (prisma.priceList.create as jest.Mock).mockResolvedValue(created);

      const result = await service.create(input);

      expect(result).toEqual(created);
      expect(prisma.priceList.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          name: 'VIP Prices',
          currencyCode: 'USD',
          isDefault: false,
          priority: 0,
        }),
      });
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('should create a default price list within a transaction', async () => {
      const input = {
        name: 'New Default',
        currencyCode: 'EUR',
        isDefault: true,
        priority: 1,
      };
      const created = { id: 'pl-3', ...input };

      (prisma.$transaction as jest.Mock).mockImplementation(async (fn: Function) => {
        const tx = {
          priceList: {
            updateMany: jest.fn().mockResolvedValue({ count: 1 }),
            create: jest.fn().mockResolvedValue(created),
          },
        };
        return fn(tx);
      });

      const result = await service.create(input);

      expect(result).toEqual(created);
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    });

    it('should default priority to 0 when not provided', async () => {
      const input = {
        name: 'Basic',
        currencyCode: 'USD',
        isDefault: false,
      };
      const created = { id: 'pl-4', ...input, priority: 0 };
      (prisma.priceList.create as jest.Mock).mockResolvedValue(created);

      await service.create(input);

      expect(prisma.priceList.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ priority: 0 }),
      });
    });

    it('should use provided priority value', async () => {
      const input = {
        name: 'Priority List',
        currencyCode: 'USD',
        priority: 5,
      };
      const created = { id: 'pl-5', ...input, isDefault: false };
      (prisma.priceList.create as jest.Mock).mockResolvedValue(created);

      await service.create(input);

      expect(prisma.priceList.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ priority: 5 }),
      });
    });

    it('should pass startsAt and endsAt when provided', async () => {
      const startsAt = new Date('2026-01-01');
      const endsAt = new Date('2026-12-31');
      const input = {
        name: 'Seasonal',
        currencyCode: 'USD',
        startsAt,
        endsAt,
      };
      const created = { id: 'pl-6', ...input, isDefault: false, priority: 0 };
      (prisma.priceList.create as jest.Mock).mockResolvedValue(created);

      await service.create(input);

      expect(prisma.priceList.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ startsAt, endsAt }),
      });
    });
  });

  describe('update', () => {
    it('should update a non-default price list without transaction', async () => {
      (prisma.priceList.findUnique as jest.Mock).mockResolvedValue(mockPriceList);
      const updated = { ...mockPriceList, name: 'Updated Name' };
      (prisma.priceList.update as jest.Mock).mockResolvedValue(updated);

      const result = await service.update('pl-1', { name: 'Updated Name' });

      expect(result).toEqual(updated);
      expect(prisma.priceList.update).toHaveBeenCalledWith({
        where: { id: 'pl-1' },
        data: expect.objectContaining({ name: 'Updated Name' }),
      });
    });

    it('should return null when price list does not exist', async () => {
      (prisma.priceList.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await service.update('nonexistent', { name: 'No Update' });

      expect(result).toBeNull();
      expect(prisma.priceList.update).not.toHaveBeenCalled();
    });

    it('should update to default within a transaction and unset other defaults', async () => {
      (prisma.priceList.findUnique as jest.Mock).mockResolvedValue({
        ...mockPriceList,
        isDefault: false,
      });

      const updated = { ...mockPriceList, isDefault: true };
      (prisma.$transaction as jest.Mock).mockImplementation(async (fn: Function) => {
        const tx = {
          priceList: {
            updateMany: jest.fn().mockResolvedValue({ count: 1 }),
            update: jest.fn().mockResolvedValue(updated),
          },
        };
        return fn(tx);
      });

      const result = await service.update('pl-1', { isDefault: true });

      expect(result).toEqual(updated);
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    });

    it('should update multiple fields at once', async () => {
      (prisma.priceList.findUnique as jest.Mock).mockResolvedValue(mockPriceList);
      const updated = { ...mockPriceList, name: 'New', description: 'Desc', priority: 5 };
      (prisma.priceList.update as jest.Mock).mockResolvedValue(updated);

      const result = await service.update('pl-1', {
        name: 'New',
        description: 'Desc',
        priority: 5,
      });

      expect(result).toEqual(updated);
    });

    it('should handle setting startsAt and endsAt to null', async () => {
      (prisma.priceList.findUnique as jest.Mock).mockResolvedValue(mockPriceList);
      const updated = { ...mockPriceList, startsAt: null, endsAt: null };
      (prisma.priceList.update as jest.Mock).mockResolvedValue(updated);

      const result = await service.update('pl-1', { startsAt: null, endsAt: null });

      expect(result).toEqual(updated);
    });
  });

  describe('delete', () => {
    it('should delete a price list and return true', async () => {
      (prisma.priceList.findUnique as jest.Mock).mockResolvedValue(mockPriceList);
      (prisma.priceList.delete as jest.Mock).mockResolvedValue(mockPriceList);

      const result = await service.delete('pl-1');

      expect(result).toBe(true);
      expect(prisma.priceList.delete).toHaveBeenCalledWith({ where: { id: 'pl-1' } });
    });

    it('should return false when price list does not exist', async () => {
      (prisma.priceList.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await service.delete('nonexistent');

      expect(result).toBe(false);
      expect(prisma.priceList.delete).not.toHaveBeenCalled();
    });
  });
});
