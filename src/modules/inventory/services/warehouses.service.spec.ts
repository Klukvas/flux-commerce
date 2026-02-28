import { WarehousesService, WarehouseError } from './warehouses.service';
import { PrismaService } from '../../../common/database/prisma.service';

describe('WarehousesService', () => {
  let service: WarehousesService;
  let prisma: jest.Mocked<PrismaService>;

  const mockWarehouse = {
    id: 'wh-1',
    name: 'Main Warehouse',
    code: 'MAIN',
    address1: '123 Main St',
    address2: null,
    city: 'New York',
    state: 'NY',
    postalCode: '10001',
    countryCode: 'US',
    isActive: true,
    priority: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    prisma = {
      warehouse: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
    } as unknown as jest.Mocked<PrismaService>;

    service = new WarehousesService(prisma);
  });

  describe('findAll', () => {
    it('should return all warehouses ordered by priority', async () => {
      (prisma.warehouse.findMany as jest.Mock).mockResolvedValue([mockWarehouse]);

      const result = await service.findAll();
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual(mockWarehouse);
      expect(prisma.warehouse.findMany).toHaveBeenCalledWith({
        orderBy: { priority: 'asc' },
      });
    });

    it('should return empty array when no warehouses exist', async () => {
      (prisma.warehouse.findMany as jest.Mock).mockResolvedValue([]);

      const result = await service.findAll();
      expect(result).toHaveLength(0);
    });
  });

  describe('findById', () => {
    it('should return warehouse by id', async () => {
      (prisma.warehouse.findUnique as jest.Mock).mockResolvedValue(mockWarehouse);

      const result = await service.findById('wh-1');
      expect(result).toEqual(mockWarehouse);
      expect(prisma.warehouse.findUnique).toHaveBeenCalledWith({
        where: { id: 'wh-1' },
      });
    });

    it('should return null when warehouse does not exist', async () => {
      (prisma.warehouse.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await service.findById('missing');
      expect(result).toBeNull();
    });
  });

  describe('create', () => {
    it('should create a warehouse with defaults', async () => {
      (prisma.warehouse.create as jest.Mock).mockResolvedValue(mockWarehouse);

      const result = await service.create({ name: 'Main Warehouse', code: 'MAIN' });
      expect(result).toEqual(mockWarehouse);
      expect(prisma.warehouse.create).toHaveBeenCalledWith({
        data: {
          name: 'Main Warehouse',
          code: 'MAIN',
          address1: undefined,
          address2: undefined,
          city: undefined,
          state: undefined,
          postalCode: undefined,
          countryCode: undefined,
          isActive: true,
          priority: 0,
        },
      });
    });

    it('should create a warehouse with all fields', async () => {
      (prisma.warehouse.create as jest.Mock).mockResolvedValue(mockWarehouse);

      const input = {
        name: 'Main Warehouse',
        code: 'MAIN',
        address1: '123 Main St',
        address2: 'Suite 100',
        city: 'New York',
        state: 'NY',
        postalCode: '10001',
        countryCode: 'US',
        isActive: false,
        priority: 5,
      };

      await service.create(input);
      expect(prisma.warehouse.create).toHaveBeenCalledWith({
        data: {
          name: 'Main Warehouse',
          code: 'MAIN',
          address1: '123 Main St',
          address2: 'Suite 100',
          city: 'New York',
          state: 'NY',
          postalCode: '10001',
          countryCode: 'US',
          isActive: false,
          priority: 5,
        },
      });
    });

    it('should throw WarehouseError on duplicate code (P2002)', async () => {
      const prismaError = Object.assign(new Error('Unique constraint'), { code: 'P2002' });
      (prisma.warehouse.create as jest.Mock).mockRejectedValue(prismaError);

      await expect(
        service.create({ name: 'Duplicate', code: 'MAIN' }),
      ).rejects.toThrow(WarehouseError);
      await expect(
        service.create({ name: 'Duplicate', code: 'MAIN' }),
      ).rejects.toThrow('Warehouse with code "MAIN" already exists');
    });

    it('should rethrow unexpected errors', async () => {
      const error = new Error('Database connection lost');
      (prisma.warehouse.create as jest.Mock).mockRejectedValue(error);

      await expect(
        service.create({ name: 'Test', code: 'TST' }),
      ).rejects.toThrow('Database connection lost');
    });
  });

  describe('update', () => {
    it('should update an existing warehouse', async () => {
      const updated = { ...mockWarehouse, name: 'Updated Warehouse' };
      (prisma.warehouse.findUnique as jest.Mock).mockResolvedValue(mockWarehouse);
      (prisma.warehouse.update as jest.Mock).mockResolvedValue(updated);

      const result = await service.update('wh-1', { name: 'Updated Warehouse' });
      expect(result).toEqual(updated);
      expect(result?.name).toBe('Updated Warehouse');
    });

    it('should return null when warehouse does not exist', async () => {
      (prisma.warehouse.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await service.update('missing', { name: 'Test' });
      expect(result).toBeNull();
      expect(prisma.warehouse.update).not.toHaveBeenCalled();
    });

    it('should only include defined fields in update data', async () => {
      (prisma.warehouse.findUnique as jest.Mock).mockResolvedValue(mockWarehouse);
      (prisma.warehouse.update as jest.Mock).mockResolvedValue({
        ...mockWarehouse,
        name: 'New Name',
        isActive: false,
      });

      await service.update('wh-1', { name: 'New Name', isActive: false });
      expect(prisma.warehouse.update).toHaveBeenCalledWith({
        where: { id: 'wh-1' },
        data: {
          name: 'New Name',
          isActive: false,
        },
      });
    });

    it('should update all optional fields when provided', async () => {
      (prisma.warehouse.findUnique as jest.Mock).mockResolvedValue(mockWarehouse);
      (prisma.warehouse.update as jest.Mock).mockResolvedValue(mockWarehouse);

      await service.update('wh-1', {
        name: 'Updated',
        address1: 'New Addr',
        address2: 'Floor 2',
        city: 'LA',
        state: 'CA',
        postalCode: '90001',
        countryCode: 'US',
        isActive: false,
        priority: 10,
      });

      expect(prisma.warehouse.update).toHaveBeenCalledWith({
        where: { id: 'wh-1' },
        data: {
          name: 'Updated',
          address1: 'New Addr',
          address2: 'Floor 2',
          city: 'LA',
          state: 'CA',
          postalCode: '90001',
          countryCode: 'US',
          isActive: false,
          priority: 10,
        },
      });
    });

    it('should send empty data when no fields are provided', async () => {
      (prisma.warehouse.findUnique as jest.Mock).mockResolvedValue(mockWarehouse);
      (prisma.warehouse.update as jest.Mock).mockResolvedValue(mockWarehouse);

      await service.update('wh-1', {});
      expect(prisma.warehouse.update).toHaveBeenCalledWith({
        where: { id: 'wh-1' },
        data: {},
      });
    });
  });

  describe('delete', () => {
    it('should delete an existing warehouse and return true', async () => {
      (prisma.warehouse.findUnique as jest.Mock).mockResolvedValue(mockWarehouse);
      (prisma.warehouse.delete as jest.Mock).mockResolvedValue(mockWarehouse);

      const result = await service.delete('wh-1');
      expect(result).toBe(true);
      expect(prisma.warehouse.delete).toHaveBeenCalledWith({ where: { id: 'wh-1' } });
    });

    it('should return false when warehouse does not exist', async () => {
      (prisma.warehouse.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await service.delete('missing');
      expect(result).toBe(false);
      expect(prisma.warehouse.delete).not.toHaveBeenCalled();
    });
  });
});
