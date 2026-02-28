import { ShippingMethodsService } from './shipping-methods.service';
import { PrismaService } from '../../../common/database/prisma.service';

describe('ShippingMethodsService', () => {
  let service: ShippingMethodsService;
  let prisma: jest.Mocked<PrismaService>;

  beforeEach(() => {
    prisma = {
      shippingMethod: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
      },
    } as unknown as jest.Mocked<PrismaService>;

    service = new ShippingMethodsService(prisma);
  });

  describe('findAll', () => {
    it('should return all shipping methods ordered by name', async () => {
      const mockMethods = [
        { id: 'method-1', name: 'Express' },
        { id: 'method-2', name: 'Standard' },
      ];
      (prisma.shippingMethod.findMany as jest.Mock).mockResolvedValue(mockMethods);

      const result = await service.findAll();

      expect(result).toEqual(mockMethods);
      expect(prisma.shippingMethod.findMany).toHaveBeenCalledWith({
        orderBy: { name: 'asc' },
      });
    });
  });

  describe('findById', () => {
    it('should return a shipping method by ID', async () => {
      const mockMethod = { id: 'method-1', name: 'Express' };
      (prisma.shippingMethod.findUnique as jest.Mock).mockResolvedValue(mockMethod);

      const result = await service.findById('method-1');

      expect(result).toEqual(mockMethod);
      expect(prisma.shippingMethod.findUnique).toHaveBeenCalledWith({
        where: { id: 'method-1' },
      });
    });

    it('should return null when method is not found', async () => {
      (prisma.shippingMethod.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await service.findById('nonexistent');

      expect(result).toBeNull();
    });
  });

  describe('findActive', () => {
    it('should return only active shipping methods', async () => {
      const activeMethods = [{ id: 'method-1', name: 'Express', isActive: true }];
      (prisma.shippingMethod.findMany as jest.Mock).mockResolvedValue(activeMethods);

      const result = await service.findActive();

      expect(result).toEqual(activeMethods);
      expect(prisma.shippingMethod.findMany).toHaveBeenCalledWith({
        where: { isActive: true },
        orderBy: { name: 'asc' },
      });
    });

    it('should return empty array when no active methods exist', async () => {
      (prisma.shippingMethod.findMany as jest.Mock).mockResolvedValue([]);

      const result = await service.findActive();

      expect(result).toEqual([]);
    });
  });

  describe('create', () => {
    it('should create a new shipping method', async () => {
      const input = {
        name: 'Next Day',
        description: 'Next day delivery',
        carrier: 'FedEx',
        minDeliveryDays: 1,
        maxDeliveryDays: 1,
      };
      const created = { id: 'method-new', ...input, isActive: true };
      (prisma.shippingMethod.create as jest.Mock).mockResolvedValue(created);

      const result = await service.create(input);

      expect(result).toEqual(created);
      expect(prisma.shippingMethod.create).toHaveBeenCalledWith({ data: input });
    });

    it('should create a shipping method with minimal data', async () => {
      const input = { name: 'Basic' };
      const created = { id: 'method-basic', ...input, isActive: true };
      (prisma.shippingMethod.create as jest.Mock).mockResolvedValue(created);

      const result = await service.create(input);

      expect(result).toEqual(created);
    });
  });
});
