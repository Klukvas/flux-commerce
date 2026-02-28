import { OrderNumberService } from './order-number.service';
import { PrismaService } from '../../../common/database/prisma.service';

const ORDER_NUMBER_REGEX = /^ORD-\d{8}-[A-Z0-9]{4}$/;

describe('OrderNumberService', () => {
  let service: OrderNumberService;
  let prisma: jest.Mocked<PrismaService>;

  beforeEach(() => {
    prisma = {
      order: {
        findUnique: jest.fn(),
      },
    } as unknown as jest.Mocked<PrismaService>;

    service = new OrderNumberService(prisma);
  });

  describe('generate', () => {
    it('should return a string matching ORD-YYYYMMDD-XXXX format', async () => {
      (prisma.order.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await service.generate();

      expect(result).toMatch(ORDER_NUMBER_REGEX);
    });

    it('should return the first number when no collision exists', async () => {
      (prisma.order.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await service.generate();

      expect(prisma.order.findUnique).toHaveBeenCalledTimes(1);
      expect(prisma.order.findUnique).toHaveBeenCalledWith({
        where: { number: result },
        select: { id: true },
      });
      expect(result).toMatch(ORDER_NUMBER_REGEX);
    });

    it('should retry on collision and return the first unique number', async () => {
      (prisma.order.findUnique as jest.Mock)
        .mockResolvedValueOnce({ id: 'existing-1' })
        .mockResolvedValueOnce({ id: 'existing-2' })
        .mockResolvedValueOnce(null);

      const result = await service.generate();

      expect(prisma.order.findUnique).toHaveBeenCalledTimes(3);
      expect(result).toMatch(ORDER_NUMBER_REGEX);
    });

    it('should throw Error after 5 collisions (MAX_RETRIES)', async () => {
      (prisma.order.findUnique as jest.Mock).mockResolvedValue({ id: 'always-exists' });

      await expect(service.generate()).rejects.toThrow(
        'Failed to generate unique order number after max retries',
      );

      expect(prisma.order.findUnique).toHaveBeenCalledTimes(5);
    });

    it('should produce a number with a valid date segment matching today', async () => {
      (prisma.order.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await service.generate();

      const now = new Date();
      const yyyy = now.getFullYear();
      const mm = String(now.getMonth() + 1).padStart(2, '0');
      const dd = String(now.getDate()).padStart(2, '0');
      const expectedPrefix = `ORD-${yyyy}${mm}${dd}-`;

      expect(result.startsWith(expectedPrefix)).toBe(true);
    });

    it('should produce a 4-character alphanumeric random suffix', async () => {
      (prisma.order.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await service.generate();

      const suffix = result.split('-').pop()!;
      expect(suffix).toHaveLength(4);
      expect(suffix).toMatch(/^[A-Z0-9]{4}$/);
    });
  });
});
