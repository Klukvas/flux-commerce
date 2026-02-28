import { CartCleanupProcessor } from './cart-cleanup.processor';
import { PrismaService } from '../../../common/database/prisma.service';
import type { Job } from 'bullmq';

describe('CartCleanupProcessor', () => {
  let processor: CartCleanupProcessor;
  let prisma: jest.Mocked<PrismaService>;

  const createJob = (name: string): Job =>
    ({ name, id: 'job-1' }) as unknown as Job;

  beforeEach(() => {
    prisma = {
      cart: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    } as unknown as jest.Mocked<PrismaService>;

    processor = new CartCleanupProcessor(prisma);
  });

  describe('process', () => {
    it('should expire guest carts that have passed their expiresAt', async () => {
      (prisma.cart.updateMany as jest.Mock)
        .mockResolvedValueOnce({ count: 5 })   // expired
        .mockResolvedValueOnce({ count: 3 });   // abandoned

      const job = createJob('expire-carts');

      await processor.process(job);

      // First call: expired carts
      expect(prisma.cart.updateMany).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({
          where: expect.objectContaining({
            status: 'ACTIVE',
            customerId: null,
            expiresAt: expect.objectContaining({ lt: expect.any(Date) }),
          }),
          data: { status: 'EXPIRED' },
        }),
      );

      // Second call: abandoned carts
      expect(prisma.cart.updateMany).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          where: expect.objectContaining({
            status: 'ACTIVE',
            updatedAt: expect.objectContaining({ lt: expect.any(Date) }),
          }),
          data: { status: 'ABANDONED' },
        }),
      );
    });

    it('should skip processing for non-expire-carts jobs', async () => {
      const job = createJob('some-other-job');

      await processor.process(job);

      expect(prisma.cart.updateMany).not.toHaveBeenCalled();
    });

    it('should handle zero expired and zero abandoned carts', async () => {
      (prisma.cart.updateMany as jest.Mock)
        .mockResolvedValueOnce({ count: 0 })
        .mockResolvedValueOnce({ count: 0 });

      const job = createJob('expire-carts');

      await expect(processor.process(job)).resolves.not.toThrow();
      expect(prisma.cart.updateMany).toHaveBeenCalledTimes(2);
    });

    it('should use 90-day threshold for abandoned carts', async () => {
      (prisma.cart.updateMany as jest.Mock)
        .mockResolvedValueOnce({ count: 0 })
        .mockResolvedValueOnce({ count: 1 });

      const job = createJob('expire-carts');
      const before = Date.now();

      await processor.process(job);

      const after = Date.now();
      const ninetyDaysMs = 90 * 24 * 60 * 60 * 1000;

      // The abandoned threshold should be roughly 90 days ago
      const abandonedCall = (prisma.cart.updateMany as jest.Mock).mock.calls[1];
      const updatedAtThreshold = abandonedCall[0].where.updatedAt.lt as Date;
      const thresholdTime = updatedAtThreshold.getTime();

      expect(thresholdTime).toBeGreaterThanOrEqual(before - ninetyDaysMs - 100);
      expect(thresholdTime).toBeLessThanOrEqual(after - ninetyDaysMs + 100);
    });
  });
});
