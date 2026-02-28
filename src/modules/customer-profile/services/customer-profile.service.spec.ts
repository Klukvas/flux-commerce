import { CustomerProfileService } from './customer-profile.service';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../common/database/prisma.service';

describe('CustomerProfileService', () => {
  let service: CustomerProfileService;
  let prisma: jest.Mocked<PrismaService>;

  const mockCustomer = {
    id: 'cust-1',
    email: 'john@example.com',
    firstName: 'John',
    lastName: 'Doe',
    phone: null,
    passwordHash: 'hashed',
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    addresses: [],
    preferences: null,
  };

  beforeEach(() => {
    prisma = {
      customer: {
        findFirst: jest.fn(),
        update: jest.fn(),
      },
    } as unknown as jest.Mocked<PrismaService>;

    service = new CustomerProfileService(prisma);
  });

  describe('getProfile', () => {
    it('should return profile with addresses and preferences', async () => {
      (prisma.customer.findFirst as jest.Mock).mockResolvedValue(mockCustomer);

      const result = await service.getProfile('cust-1');
      expect(result).toEqual(mockCustomer);
      expect(prisma.customer.findFirst).toHaveBeenCalledWith({
        where: { id: 'cust-1', deletedAt: null },
        include: expect.objectContaining({
          addresses: expect.any(Object),
          preferences: true,
        }),
      });
    });

    it('should return null for non-existent customer', async () => {
      (prisma.customer.findFirst as jest.Mock).mockResolvedValue(null);

      const result = await service.getProfile('missing');
      expect(result).toBeNull();
    });

    it('should return null for deleted customer', async () => {
      (prisma.customer.findFirst as jest.Mock).mockResolvedValue(null);

      const result = await service.getProfile('deleted-cust');
      expect(result).toBeNull();
    });
  });

  describe('updateProfile', () => {
    it('should update firstName only', async () => {
      const updated = { ...mockCustomer, firstName: 'Jane' };
      (prisma.customer.update as jest.Mock).mockResolvedValue(updated);

      const result = await service.updateProfile('cust-1', { firstName: 'Jane' });
      expect(result?.firstName).toBe('Jane');
      expect(prisma.customer.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { firstName: 'Jane' },
        }),
      );
    });

    it('should apply only provided fields (partial update)', async () => {
      const updated = { ...mockCustomer, phone: '+1234567890' };
      (prisma.customer.update as jest.Mock).mockResolvedValue(updated);

      const result = await service.updateProfile('cust-1', { phone: '+1234567890' });
      expect(result?.phone).toBe('+1234567890');
      expect(prisma.customer.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { phone: '+1234567890' },
        }),
      );
    });

    it('should return null when customer not found (P2025)', async () => {
      const p2025 = new Prisma.PrismaClientKnownRequestError('Record not found', {
        code: 'P2025',
        clientVersion: '5.0.0',
      });
      (prisma.customer.update as jest.Mock).mockRejectedValue(p2025);

      const result = await service.updateProfile('missing', { firstName: 'Jane' });
      expect(result).toBeNull();
    });

    it('should rethrow non-P2025 Prisma errors', async () => {
      const otherError = new Error('DB connection failed');
      (prisma.customer.update as jest.Mock).mockRejectedValue(otherError);

      await expect(service.updateProfile('cust-1', { firstName: 'Jane' })).rejects.toThrow(
        'DB connection failed',
      );
    });
  });
});
