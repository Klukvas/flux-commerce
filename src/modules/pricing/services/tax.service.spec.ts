import { TaxService } from './tax.service';
import { PricingError } from './currencies.service';
import { PrismaService } from '../../../common/database/prisma.service';
import { Prisma } from '@prisma/client';

describe('TaxService', () => {
  let service: TaxService;
  let prisma: jest.Mocked<PrismaService>;

  const mockTaxCategory = {
    id: 'tc-1',
    name: 'Standard',
    description: 'Standard tax',
    isDefault: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockTaxZone = {
    id: 'tz-1',
    name: 'US',
    countryCodes: ['US'],
    stateCodes: [],
    postalCodePattern: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockTaxRate = {
    id: 'tr-1',
    taxCategoryId: 'tc-1',
    taxZoneId: 'tz-1',
    name: 'State Tax',
    rate: new Prisma.Decimal(0.08),
    isCompound: false,
    priority: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    prisma = {
      taxCategory: {
        findMany: jest.fn(),
        create: jest.fn(),
      },
      taxZone: {
        findMany: jest.fn(),
        create: jest.fn(),
      },
      taxRate: {
        findMany: jest.fn(),
        create: jest.fn(),
      },
    } as unknown as jest.Mocked<PrismaService>;

    service = new TaxService(prisma);
  });

  // ── Tax Categories ────────────────────────────────────────

  describe('findAllCategories', () => {
    it('should return all tax categories ordered by name', async () => {
      (prisma.taxCategory.findMany as jest.Mock).mockResolvedValue([mockTaxCategory]);

      const result = await service.findAllCategories();
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual(mockTaxCategory);
      expect(prisma.taxCategory.findMany).toHaveBeenCalledWith({
        orderBy: { name: 'asc' },
      });
    });

    it('should return empty array when no categories exist', async () => {
      (prisma.taxCategory.findMany as jest.Mock).mockResolvedValue([]);

      const result = await service.findAllCategories();
      expect(result).toHaveLength(0);
    });
  });

  describe('createCategory', () => {
    it('should create a tax category with defaults', async () => {
      (prisma.taxCategory.create as jest.Mock).mockResolvedValue(mockTaxCategory);

      const result = await service.createCategory({ name: 'Standard' });
      expect(result).toEqual(mockTaxCategory);
      expect(prisma.taxCategory.create).toHaveBeenCalledWith({
        data: {
          name: 'Standard',
          description: undefined,
          isDefault: false,
        },
      });
    });

    it('should create a tax category with all fields', async () => {
      const category = { ...mockTaxCategory, isDefault: true, description: 'Default rate' };
      (prisma.taxCategory.create as jest.Mock).mockResolvedValue(category);

      const result = await service.createCategory({
        name: 'Standard',
        description: 'Default rate',
        isDefault: true,
      });

      expect(result).toEqual(category);
      expect(prisma.taxCategory.create).toHaveBeenCalledWith({
        data: {
          name: 'Standard',
          description: 'Default rate',
          isDefault: true,
        },
      });
    });

    it('should throw PricingError on duplicate name', async () => {
      const prismaError = new Prisma.PrismaClientKnownRequestError('Unique constraint', {
        code: 'P2002',
        clientVersion: '5.0.0',
      });
      (prisma.taxCategory.create as jest.Mock).mockRejectedValue(prismaError);

      await expect(service.createCategory({ name: 'Standard' })).rejects.toThrow(PricingError);
      await expect(service.createCategory({ name: 'Standard' })).rejects.toThrow(
        'Tax category with name "Standard" already exists',
      );
    });

    it('should rethrow unexpected errors', async () => {
      const error = new Error('Database connection lost');
      (prisma.taxCategory.create as jest.Mock).mockRejectedValue(error);

      await expect(service.createCategory({ name: 'Standard' })).rejects.toThrow(
        'Database connection lost',
      );
    });
  });

  // ── Tax Zones ─────────────────────────────────────────────

  describe('findAllZones', () => {
    it('should return all tax zones ordered by name', async () => {
      (prisma.taxZone.findMany as jest.Mock).mockResolvedValue([mockTaxZone]);

      const result = await service.findAllZones();
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual(mockTaxZone);
      expect(prisma.taxZone.findMany).toHaveBeenCalledWith({
        orderBy: { name: 'asc' },
      });
    });

    it('should return empty array when no zones exist', async () => {
      (prisma.taxZone.findMany as jest.Mock).mockResolvedValue([]);

      const result = await service.findAllZones();
      expect(result).toHaveLength(0);
    });
  });

  describe('createZone', () => {
    it('should create a tax zone with required fields', async () => {
      (prisma.taxZone.create as jest.Mock).mockResolvedValue(mockTaxZone);

      const result = await service.createZone({
        name: 'US',
        countryCodes: ['US'],
      });

      expect(result).toEqual(mockTaxZone);
      expect(prisma.taxZone.create).toHaveBeenCalledWith({
        data: {
          name: 'US',
          countryCodes: ['US'],
          stateCodes: [],
          postalCodePattern: undefined,
        },
      });
    });

    it('should create a tax zone with all optional fields', async () => {
      const zone = {
        ...mockTaxZone,
        stateCodes: ['CA', 'NY'],
        postalCodePattern: '9\\d{4}',
      };
      (prisma.taxZone.create as jest.Mock).mockResolvedValue(zone);

      const result = await service.createZone({
        name: 'US',
        countryCodes: ['US'],
        stateCodes: ['CA', 'NY'],
        postalCodePattern: '9\\d{4}',
      });

      expect(result).toEqual(zone);
      expect(prisma.taxZone.create).toHaveBeenCalledWith({
        data: {
          name: 'US',
          countryCodes: ['US'],
          stateCodes: ['CA', 'NY'],
          postalCodePattern: '9\\d{4}',
        },
      });
    });
  });

  // ── Tax Rates ─────────────────────────────────────────────

  describe('findAllRates', () => {
    it('should return all tax rates ordered by priority', async () => {
      (prisma.taxRate.findMany as jest.Mock).mockResolvedValue([mockTaxRate]);

      const result = await service.findAllRates();
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual(mockTaxRate);
      expect(prisma.taxRate.findMany).toHaveBeenCalledWith({
        orderBy: { priority: 'asc' },
      });
    });

    it('should return empty array when no rates exist', async () => {
      (prisma.taxRate.findMany as jest.Mock).mockResolvedValue([]);

      const result = await service.findAllRates();
      expect(result).toHaveLength(0);
    });
  });

  describe('createRate', () => {
    it('should create a tax rate with defaults', async () => {
      (prisma.taxRate.create as jest.Mock).mockResolvedValue(mockTaxRate);

      const result = await service.createRate({
        taxCategoryId: 'tc-1',
        taxZoneId: 'tz-1',
        name: 'State Tax',
        rate: 0.08,
      });

      expect(result).toEqual(mockTaxRate);
      expect(prisma.taxRate.create).toHaveBeenCalledWith({
        data: {
          taxCategoryId: 'tc-1',
          taxZoneId: 'tz-1',
          name: 'State Tax',
          rate: 0.08,
          isCompound: false,
          priority: 0,
        },
      });
    });

    it('should create a compound tax rate with custom priority', async () => {
      const rate = { ...mockTaxRate, isCompound: true, priority: 1 };
      (prisma.taxRate.create as jest.Mock).mockResolvedValue(rate);

      const result = await service.createRate({
        taxCategoryId: 'tc-1',
        taxZoneId: 'tz-1',
        name: 'State Tax',
        rate: 0.08,
        isCompound: true,
        priority: 1,
      });

      expect(result).toEqual(rate);
      expect(prisma.taxRate.create).toHaveBeenCalledWith({
        data: {
          taxCategoryId: 'tc-1',
          taxZoneId: 'tz-1',
          name: 'State Tax',
          rate: 0.08,
          isCompound: true,
          priority: 1,
        },
      });
    });

    it('should throw PricingError on duplicate category-zone combination', async () => {
      const prismaError = new Prisma.PrismaClientKnownRequestError('Unique constraint', {
        code: 'P2002',
        clientVersion: '5.0.0',
      });
      (prisma.taxRate.create as jest.Mock).mockRejectedValue(prismaError);

      await expect(
        service.createRate({
          taxCategoryId: 'tc-1',
          taxZoneId: 'tz-1',
          name: 'State Tax',
          rate: 0.08,
        }),
      ).rejects.toThrow(PricingError);
      await expect(
        service.createRate({
          taxCategoryId: 'tc-1',
          taxZoneId: 'tz-1',
          name: 'State Tax',
          rate: 0.08,
        }),
      ).rejects.toThrow('A tax rate already exists for this category and zone combination');
    });

    it('should rethrow unexpected errors', async () => {
      const error = new Error('Connection refused');
      (prisma.taxRate.create as jest.Mock).mockRejectedValue(error);

      await expect(
        service.createRate({
          taxCategoryId: 'tc-1',
          taxZoneId: 'tz-1',
          name: 'State Tax',
          rate: 0.08,
        }),
      ).rejects.toThrow('Connection refused');
    });
  });

  // ── Tax Calculation ───────────────────────────────────────

  describe('calculateTax', () => {
    it('should return zero tax when no zones match the country', async () => {
      (prisma.taxZone.findMany as jest.Mock).mockResolvedValue([]);

      const result = await service.calculateTax('tc-1', 'DE', undefined, 10000);
      expect(result).toEqual({ taxAmount: 0, rates: [] });
    });

    it('should return zero tax when zones match but no rates exist', async () => {
      (prisma.taxZone.findMany as jest.Mock).mockResolvedValue([mockTaxZone]);
      (prisma.taxRate.findMany as jest.Mock).mockResolvedValue([]);

      const result = await service.calculateTax('tc-1', 'US', undefined, 10000);
      expect(result).toEqual({ taxAmount: 0, rates: [] });
    });

    it('should calculate tax with a single non-compound rate', async () => {
      (prisma.taxZone.findMany as jest.Mock).mockResolvedValue([mockTaxZone]);
      (prisma.taxRate.findMany as jest.Mock).mockResolvedValue([
        { ...mockTaxRate, rate: 0.1, isCompound: false },
      ]);

      const result = await service.calculateTax('tc-1', 'US', undefined, 10000);
      expect(result.taxAmount).toBe(1000);
      expect(result.rates).toHaveLength(1);
      expect(result.rates[0]).toEqual({
        name: 'State Tax',
        rate: 0.1,
        amount: 1000,
      });
    });

    it('should calculate tax with multiple non-compound rates', async () => {
      (prisma.taxZone.findMany as jest.Mock).mockResolvedValue([mockTaxZone]);
      (prisma.taxRate.findMany as jest.Mock).mockResolvedValue([
        {
          ...mockTaxRate,
          id: 'tr-1',
          name: 'State Tax',
          rate: 0.06,
          isCompound: false,
          priority: 0,
        },
        {
          ...mockTaxRate,
          id: 'tr-2',
          name: 'City Tax',
          rate: 0.02,
          isCompound: false,
          priority: 1,
        },
      ]);

      const result = await service.calculateTax('tc-1', 'US', undefined, 10000);
      // 10000 * 0.06 = 600, 10000 * 0.02 = 200
      expect(result.taxAmount).toBe(800);
      expect(result.rates).toHaveLength(2);
      expect(result.rates[0]).toEqual({ name: 'State Tax', rate: 0.06, amount: 600 });
      expect(result.rates[1]).toEqual({ name: 'City Tax', rate: 0.02, amount: 200 });
    });

    it('should apply compound rate on base amount plus non-compound tax', async () => {
      (prisma.taxZone.findMany as jest.Mock).mockResolvedValue([mockTaxZone]);
      (prisma.taxRate.findMany as jest.Mock).mockResolvedValue([
        { ...mockTaxRate, id: 'tr-1', name: 'GST', rate: 0.05, isCompound: false, priority: 0 },
        { ...mockTaxRate, id: 'tr-2', name: 'QST', rate: 0.1, isCompound: true, priority: 1 },
      ]);

      const result = await service.calculateTax('tc-1', 'US', undefined, 10000);
      // Non-compound: 10000 * 0.05 = 500
      // Compound base: 10000 + 500 = 10500
      // Compound: 10500 * 0.1 = 1050
      // Total: 500 + 1050 = 1550
      expect(result.taxAmount).toBe(1550);
      expect(result.rates).toHaveLength(2);
      expect(result.rates[0]).toEqual({ name: 'GST', rate: 0.05, amount: 500 });
      expect(result.rates[1]).toEqual({ name: 'QST', rate: 0.1, amount: 1050 });
    });

    it('should filter zones by stateCode when zone has stateCodes', async () => {
      const zoneWithStates = {
        ...mockTaxZone,
        id: 'tz-2',
        stateCodes: ['CA', 'NY'],
      };
      (prisma.taxZone.findMany as jest.Mock).mockResolvedValue([zoneWithStates]);
      (prisma.taxRate.findMany as jest.Mock).mockResolvedValue([
        { ...mockTaxRate, rate: 0.08, isCompound: false },
      ]);

      const result = await service.calculateTax('tc-1', 'US', 'CA', 10000);
      expect(result.taxAmount).toBe(800);
      expect(prisma.taxRate.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            taxCategoryId: 'tc-1',
            taxZoneId: { in: ['tz-2'] },
          },
        }),
      );
    });

    it('should exclude zone when stateCode does not match', async () => {
      const zoneWithStates = {
        ...mockTaxZone,
        id: 'tz-2',
        stateCodes: ['CA', 'NY'],
      };
      (prisma.taxZone.findMany as jest.Mock).mockResolvedValue([zoneWithStates]);

      const result = await service.calculateTax('tc-1', 'US', 'TX', 10000);
      expect(result).toEqual({ taxAmount: 0, rates: [] });
    });

    it('should match zone with empty stateCodes regardless of stateCode', async () => {
      (prisma.taxZone.findMany as jest.Mock).mockResolvedValue([mockTaxZone]); // stateCodes: []
      (prisma.taxRate.findMany as jest.Mock).mockResolvedValue([
        { ...mockTaxRate, rate: 0.05, isCompound: false },
      ]);

      const result = await service.calculateTax('tc-1', 'US', 'CA', 10000);
      expect(result.taxAmount).toBe(500);
    });

    it('should match zone with empty stateCodes when stateCode is undefined', async () => {
      (prisma.taxZone.findMany as jest.Mock).mockResolvedValue([mockTaxZone]); // stateCodes: []
      (prisma.taxRate.findMany as jest.Mock).mockResolvedValue([
        { ...mockTaxRate, rate: 0.05, isCompound: false },
      ]);

      const result = await service.calculateTax('tc-1', 'US', undefined, 10000);
      expect(result.taxAmount).toBe(500);
    });

    it('should handle only compound rates (no non-compound)', async () => {
      (prisma.taxZone.findMany as jest.Mock).mockResolvedValue([mockTaxZone]);
      (prisma.taxRate.findMany as jest.Mock).mockResolvedValue([
        { ...mockTaxRate, name: 'Compound Only', rate: 0.1, isCompound: true, priority: 0 },
      ]);

      const result = await service.calculateTax('tc-1', 'US', undefined, 10000);
      // No non-compound tax, so compound base = 10000 + 0 = 10000
      // Compound: 10000 * 0.1 = 1000
      expect(result.taxAmount).toBe(1000);
      expect(result.rates).toHaveLength(1);
      expect(result.rates[0]).toEqual({ name: 'Compound Only', rate: 0.1, amount: 1000 });
    });

    it('should round tax amounts to nearest integer', async () => {
      (prisma.taxZone.findMany as jest.Mock).mockResolvedValue([mockTaxZone]);
      (prisma.taxRate.findMany as jest.Mock).mockResolvedValue([
        { ...mockTaxRate, rate: 0.07, isCompound: false },
      ]);

      // 999 * 0.07 = 69.93, rounded = 70
      const result = await service.calculateTax('tc-1', 'US', undefined, 999);
      expect(result.taxAmount).toBe(70);
      expect(result.rates[0].amount).toBe(70);
    });

    it('should combine rates from multiple matched zones', async () => {
      const generalZone = { ...mockTaxZone, id: 'tz-general', stateCodes: [] };
      const stateZone = { ...mockTaxZone, id: 'tz-state', stateCodes: ['CA'] };
      (prisma.taxZone.findMany as jest.Mock).mockResolvedValue([generalZone, stateZone]);
      (prisma.taxRate.findMany as jest.Mock).mockResolvedValue([
        { ...mockTaxRate, id: 'tr-1', name: 'Federal', rate: 0.05, isCompound: false, priority: 0 },
        { ...mockTaxRate, id: 'tr-2', name: 'State', rate: 0.03, isCompound: false, priority: 1 },
      ]);

      const result = await service.calculateTax('tc-1', 'US', 'CA', 10000);
      expect(result.taxAmount).toBe(800);
      expect(prisma.taxRate.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            taxCategoryId: 'tc-1',
            taxZoneId: { in: ['tz-general', 'tz-state'] },
          },
        }),
      );
    });
  });
});
