import { CurrenciesService, PricingError } from './currencies.service';
import { PrismaService } from '../../../common/database/prisma.service';
import { Prisma } from '@prisma/client';

describe('CurrenciesService', () => {
  let service: CurrenciesService;
  let prisma: jest.Mocked<PrismaService>;

  const mockCurrency = {
    code: 'USD',
    name: 'US Dollar',
    symbol: '$',
    decimalPlaces: 2,
    isActive: true,
  };

  beforeEach(() => {
    prisma = {
      currency: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
    } as unknown as jest.Mocked<PrismaService>;

    service = new CurrenciesService(prisma);
  });

  describe('findAll', () => {
    it('should return all currencies ordered by code', async () => {
      (prisma.currency.findMany as jest.Mock).mockResolvedValue([mockCurrency]);

      const result = await service.findAll();
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual(mockCurrency);
      expect(prisma.currency.findMany).toHaveBeenCalledWith({
        orderBy: { code: 'asc' },
      });
    });

    it('should return empty array when no currencies exist', async () => {
      (prisma.currency.findMany as jest.Mock).mockResolvedValue([]);

      const result = await service.findAll();
      expect(result).toHaveLength(0);
    });
  });

  describe('findByCode', () => {
    it('should return currency by code', async () => {
      (prisma.currency.findUnique as jest.Mock).mockResolvedValue(mockCurrency);

      const result = await service.findByCode('USD');
      expect(result).toEqual(mockCurrency);
      expect(prisma.currency.findUnique).toHaveBeenCalledWith({
        where: { code: 'USD' },
      });
    });

    it('should return null when currency not found', async () => {
      (prisma.currency.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await service.findByCode('XYZ');
      expect(result).toBeNull();
    });
  });

  describe('create', () => {
    it('should create a new currency', async () => {
      (prisma.currency.create as jest.Mock).mockResolvedValue(mockCurrency);

      const result = await service.create({
        code: 'USD',
        name: 'US Dollar',
        symbol: '$',
        decimalPlaces: 2,
      });

      expect(result).toEqual(mockCurrency);
      expect(prisma.currency.create).toHaveBeenCalledWith({
        data: {
          code: 'USD',
          name: 'US Dollar',
          symbol: '$',
          decimalPlaces: 2,
        },
      });
    });

    it('should throw PricingError on duplicate code (P2002)', async () => {
      const prismaError = new Prisma.PrismaClientKnownRequestError(
        'Unique constraint failed',
        { code: 'P2002', clientVersion: '5.0.0' },
      );
      (prisma.currency.create as jest.Mock).mockRejectedValue(prismaError);

      await expect(
        service.create({
          code: 'USD',
          name: 'US Dollar',
          symbol: '$',
          decimalPlaces: 2,
        }),
      ).rejects.toThrow(PricingError);

      await expect(
        service.create({
          code: 'USD',
          name: 'US Dollar',
          symbol: '$',
          decimalPlaces: 2,
        }),
      ).rejects.toThrow('Currency with code "USD" already exists');
    });

    it('should re-throw non-P2002 errors', async () => {
      const genericError = new Error('Database connection lost');
      (prisma.currency.create as jest.Mock).mockRejectedValue(genericError);

      await expect(
        service.create({
          code: 'USD',
          name: 'US Dollar',
          symbol: '$',
          decimalPlaces: 2,
        }),
      ).rejects.toThrow('Database connection lost');
    });
  });

  describe('update', () => {
    it('should update an existing currency', async () => {
      const updatedCurrency = { ...mockCurrency, name: 'United States Dollar' };
      (prisma.currency.findUnique as jest.Mock).mockResolvedValue(mockCurrency);
      (prisma.currency.update as jest.Mock).mockResolvedValue(updatedCurrency);

      const result = await service.update('USD', { name: 'United States Dollar' });
      expect(result).toEqual(updatedCurrency);
      expect(prisma.currency.update).toHaveBeenCalledWith({
        where: { code: 'USD' },
        data: { name: 'United States Dollar' },
      });
    });

    it('should return null when currency does not exist', async () => {
      (prisma.currency.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await service.update('XYZ', { name: 'Unknown' });
      expect(result).toBeNull();
      expect(prisma.currency.update).not.toHaveBeenCalled();
    });

    it('should only include provided fields in update', async () => {
      (prisma.currency.findUnique as jest.Mock).mockResolvedValue(mockCurrency);
      (prisma.currency.update as jest.Mock).mockResolvedValue({
        ...mockCurrency,
        isActive: false,
      });

      await service.update('USD', { isActive: false });
      expect(prisma.currency.update).toHaveBeenCalledWith({
        where: { code: 'USD' },
        data: { isActive: false },
      });
    });
  });

  describe('delete', () => {
    it('should delete an existing currency and return true', async () => {
      (prisma.currency.findUnique as jest.Mock).mockResolvedValue(mockCurrency);
      (prisma.currency.delete as jest.Mock).mockResolvedValue(mockCurrency);

      const result = await service.delete('USD');
      expect(result).toBe(true);
      expect(prisma.currency.delete).toHaveBeenCalledWith({
        where: { code: 'USD' },
      });
    });

    it('should return false when currency does not exist', async () => {
      (prisma.currency.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await service.delete('XYZ');
      expect(result).toBe(false);
      expect(prisma.currency.delete).not.toHaveBeenCalled();
    });
  });
});
