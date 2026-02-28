import { CustomerAddressesService } from './customer-addresses.service';
import { PrismaService } from '../../../common/database/prisma.service';

describe('CustomerAddressesService', () => {
  let service: CustomerAddressesService;
  let prisma: jest.Mocked<PrismaService>;

  const mockAddress = {
    id: 'addr-1',
    customerId: 'cust-1',
    label: 'Home',
    firstName: 'John',
    lastName: 'Doe',
    company: null,
    line1: '123 Main St',
    line2: null,
    city: 'New York',
    state: 'NY',
    postalCode: '10001',
    countryCode: 'US',
    phone: null,
    isDefaultShipping: true,
    isDefaultBilling: false,
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    prisma = {
      customerAddress: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      $transaction: jest.fn((fn) => fn(prisma)),
    } as unknown as jest.Mocked<PrismaService>;

    service = new CustomerAddressesService(prisma);
  });

  describe('findAll', () => {
    it('should return non-deleted addresses for customer', async () => {
      (prisma.customerAddress.findMany as jest.Mock).mockResolvedValue([mockAddress]);

      const result = await service.findAll('cust-1');
      expect(result).toHaveLength(1);
      expect(prisma.customerAddress.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { customerId: 'cust-1', deletedAt: null },
        }),
      );
    });
  });

  describe('findById', () => {
    it('should find address scoped to customer', async () => {
      (prisma.customerAddress.findFirst as jest.Mock).mockResolvedValue(mockAddress);

      const result = await service.findById('addr-1', 'cust-1');
      expect(result).toEqual(mockAddress);
      expect(prisma.customerAddress.findFirst).toHaveBeenCalledWith({
        where: { id: 'addr-1', customerId: 'cust-1', deletedAt: null },
      });
    });
  });

  describe('create', () => {
    it('should create address', async () => {
      (prisma.customerAddress.create as jest.Mock).mockResolvedValue(mockAddress);

      const result = await service.create('cust-1', {
        firstName: 'John',
        lastName: 'Doe',
        line1: '123 Main St',
        city: 'New York',
        postalCode: '10001',
        countryCode: 'US',
      });

      expect(result).toEqual(mockAddress);
    });

    it('should unset existing default shipping when creating new default', async () => {
      (prisma.customerAddress.updateMany as jest.Mock).mockResolvedValue({ count: 1 });
      (prisma.customerAddress.create as jest.Mock).mockResolvedValue(mockAddress);

      await service.create('cust-1', {
        firstName: 'John',
        lastName: 'Doe',
        line1: '456 Oak Ave',
        city: 'Boston',
        postalCode: '02101',
        countryCode: 'US',
        isDefaultShipping: true,
      });

      expect(prisma.customerAddress.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            customerId: 'cust-1',
            isDefaultShipping: true,
          }),
          data: { isDefaultShipping: false },
        }),
      );
    });

    it('should unset existing default billing when creating new default', async () => {
      (prisma.customerAddress.updateMany as jest.Mock).mockResolvedValue({ count: 1 });
      (prisma.customerAddress.create as jest.Mock).mockResolvedValue(mockAddress);

      await service.create('cust-1', {
        firstName: 'John',
        lastName: 'Doe',
        line1: '456 Oak Ave',
        city: 'Boston',
        postalCode: '02101',
        countryCode: 'US',
        isDefaultBilling: true,
      });

      expect(prisma.customerAddress.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            customerId: 'cust-1',
            isDefaultBilling: true,
          }),
          data: { isDefaultBilling: false },
        }),
      );
    });
  });

  describe('update', () => {
    it('should update existing address', async () => {
      (prisma.customerAddress.findFirst as jest.Mock).mockResolvedValue(mockAddress);
      (prisma.customerAddress.update as jest.Mock).mockResolvedValue({
        ...mockAddress,
        city: 'Boston',
      });

      const result = await service.update('addr-1', 'cust-1', { city: 'Boston' });
      expect(result?.city).toBe('Boston');
    });

    it('should return null for non-existent address', async () => {
      (prisma.customerAddress.findFirst as jest.Mock).mockResolvedValue(null);

      const result = await service.update('missing', 'cust-1', { city: 'Boston' });
      expect(result).toBeNull();
    });

    it('should swap default shipping on update', async () => {
      (prisma.customerAddress.findFirst as jest.Mock).mockResolvedValue(mockAddress);
      (prisma.customerAddress.updateMany as jest.Mock).mockResolvedValue({ count: 1 });
      (prisma.customerAddress.update as jest.Mock).mockResolvedValue({
        ...mockAddress,
        isDefaultShipping: true,
      });

      await service.update('addr-1', 'cust-1', { isDefaultShipping: true });

      expect(prisma.customerAddress.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            customerId: 'cust-1',
            isDefaultShipping: true,
            id: { not: 'addr-1' },
          }),
        }),
      );
    });
  });

  describe('delete', () => {
    it('should soft delete address', async () => {
      (prisma.customerAddress.findFirst as jest.Mock).mockResolvedValue(mockAddress);
      (prisma.customerAddress.update as jest.Mock).mockResolvedValue({
        ...mockAddress,
        deletedAt: new Date(),
      });

      const result = await service.delete('addr-1', 'cust-1');
      expect(result).toBe(true);
    });

    it('should return false for non-existent address', async () => {
      (prisma.customerAddress.findFirst as jest.Mock).mockResolvedValue(null);

      const result = await service.delete('missing', 'cust-1');
      expect(result).toBe(false);
    });
  });
});
