jest.mock('@nestjs/bullmq', () => ({
  Processor: () => () => {},
  WorkerHost: class {},
}));

import { CheckoutCleanupProcessor } from './checkout-cleanup.processor';
import { PrismaService } from '../../../common/database/prisma.service';
import { InventoryService } from '../../inventory/services/inventory.service';
import { IdempotencyService } from '../../payments/services/idempotency.service';
import { Job } from 'bullmq';

describe('CheckoutCleanupProcessor', () => {
  let processor: CheckoutCleanupProcessor;
  let prisma: jest.Mocked<PrismaService>;
  let inventory: jest.Mocked<InventoryService>;
  let idempotency: jest.Mocked<IdempotencyService>;

  const makeJob = (name: string): Job => ({ name }) as unknown as Job;

  beforeEach(() => {
    prisma = {
      checkout: {
        findMany: jest.fn(),
        update: jest.fn(),
      },
      inventoryReservation: {
        findMany: jest.fn(),
      },
    } as unknown as jest.Mocked<PrismaService>;

    inventory = {
      releaseReservation: jest.fn(),
    } as unknown as jest.Mocked<InventoryService>;

    idempotency = {
      cleanupExpired: jest.fn(),
    } as unknown as jest.Mocked<IdempotencyService>;

    processor = new CheckoutCleanupProcessor(prisma, inventory, idempotency);
  });

  describe('process - expire-checkouts', () => {
    it('should return early without updates when no expired checkouts exist', async () => {
      (prisma.checkout.findMany as jest.Mock).mockResolvedValue([]);

      await processor.process(makeJob('expire-checkouts'));

      expect(prisma.checkout.findMany).toHaveBeenCalledWith({
        where: {
          expiresAt: { lt: expect.any(Date) },
          status: { notIn: ['COMPLETED', 'EXPIRED'] },
        },
        select: { id: true, cartId: true },
      });
      expect(prisma.inventoryReservation.findMany).not.toHaveBeenCalled();
      expect(prisma.checkout.update).not.toHaveBeenCalled();
    });

    it('should release reservations and mark expired checkouts as EXPIRED', async () => {
      const expiredCheckouts = [
        { id: 'chk-1', cartId: 'cart-1' },
        { id: 'chk-2', cartId: 'cart-2' },
      ];
      (prisma.checkout.findMany as jest.Mock).mockResolvedValue(expiredCheckouts);

      const reservationsChk1 = [
        { id: 'res-1', checkoutId: 'chk-1', status: 'PENDING' },
        { id: 'res-2', checkoutId: 'chk-1', status: 'CONFIRMED' },
      ];
      const reservationsChk2 = [{ id: 'res-3', checkoutId: 'chk-2', status: 'PENDING' }];

      (prisma.inventoryReservation.findMany as jest.Mock)
        .mockResolvedValueOnce(reservationsChk1)
        .mockResolvedValueOnce(reservationsChk2);

      (inventory.releaseReservation as jest.Mock).mockResolvedValue(null);
      (prisma.checkout.update as jest.Mock).mockResolvedValue({});

      await processor.process(makeJob('expire-checkouts'));

      expect(prisma.inventoryReservation.findMany).toHaveBeenCalledTimes(2);
      expect(prisma.inventoryReservation.findMany).toHaveBeenCalledWith({
        where: {
          checkoutId: 'chk-1',
          status: { in: ['PENDING', 'CONFIRMED'] },
        },
      });
      expect(prisma.inventoryReservation.findMany).toHaveBeenCalledWith({
        where: {
          checkoutId: 'chk-2',
          status: { in: ['PENDING', 'CONFIRMED'] },
        },
      });

      expect(inventory.releaseReservation).toHaveBeenCalledTimes(3);
      expect(inventory.releaseReservation).toHaveBeenCalledWith('res-1');
      expect(inventory.releaseReservation).toHaveBeenCalledWith('res-2');
      expect(inventory.releaseReservation).toHaveBeenCalledWith('res-3');

      expect(prisma.checkout.update).toHaveBeenCalledTimes(2);
      expect(prisma.checkout.update).toHaveBeenCalledWith({
        where: { id: 'chk-1' },
        data: { status: 'EXPIRED' },
      });
      expect(prisma.checkout.update).toHaveBeenCalledWith({
        where: { id: 'chk-2' },
        data: { status: 'EXPIRED' },
      });
    });

    it('should log error and continue when a reservation release fails', async () => {
      const expiredCheckouts = [{ id: 'chk-1', cartId: 'cart-1' }];
      (prisma.checkout.findMany as jest.Mock).mockResolvedValue(expiredCheckouts);

      const reservations = [
        { id: 'res-fail', checkoutId: 'chk-1', status: 'PENDING' },
        { id: 'res-ok', checkoutId: 'chk-1', status: 'CONFIRMED' },
      ];
      (prisma.inventoryReservation.findMany as jest.Mock).mockResolvedValue(reservations);

      (inventory.releaseReservation as jest.Mock)
        .mockRejectedValueOnce(new Error('Release failed'))
        .mockResolvedValueOnce(null);

      (prisma.checkout.update as jest.Mock).mockResolvedValue({});

      await processor.process(makeJob('expire-checkouts'));

      expect(inventory.releaseReservation).toHaveBeenCalledTimes(2);
      expect(inventory.releaseReservation).toHaveBeenCalledWith('res-fail');
      expect(inventory.releaseReservation).toHaveBeenCalledWith('res-ok');

      expect(prisma.checkout.update).toHaveBeenCalledWith({
        where: { id: 'chk-1' },
        data: { status: 'EXPIRED' },
      });
    });

    it('should handle non-Error thrown values in reservation release', async () => {
      const expiredCheckouts = [{ id: 'chk-1', cartId: 'cart-1' }];
      (prisma.checkout.findMany as jest.Mock).mockResolvedValue(expiredCheckouts);

      const reservations = [{ id: 'res-1', checkoutId: 'chk-1', status: 'PENDING' }];
      (prisma.inventoryReservation.findMany as jest.Mock).mockResolvedValue(reservations);

      (inventory.releaseReservation as jest.Mock).mockRejectedValueOnce('string error');
      (prisma.checkout.update as jest.Mock).mockResolvedValue({});

      await processor.process(makeJob('expire-checkouts'));

      expect(prisma.checkout.update).toHaveBeenCalledWith({
        where: { id: 'chk-1' },
        data: { status: 'EXPIRED' },
      });
    });

    it('should handle expired checkout with no active reservations', async () => {
      const expiredCheckouts = [{ id: 'chk-1', cartId: 'cart-1' }];
      (prisma.checkout.findMany as jest.Mock).mockResolvedValue(expiredCheckouts);
      (prisma.inventoryReservation.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.checkout.update as jest.Mock).mockResolvedValue({});

      await processor.process(makeJob('expire-checkouts'));

      expect(inventory.releaseReservation).not.toHaveBeenCalled();
      expect(prisma.checkout.update).toHaveBeenCalledWith({
        where: { id: 'chk-1' },
        data: { status: 'EXPIRED' },
      });
    });
  });

  describe('process - expire-idempotency-keys', () => {
    it('should delegate to idempotency.cleanupExpired()', async () => {
      (idempotency.cleanupExpired as jest.Mock).mockResolvedValue(5);

      await processor.process(makeJob('expire-idempotency-keys'));

      expect(idempotency.cleanupExpired).toHaveBeenCalledTimes(1);
      expect(prisma.checkout.findMany).not.toHaveBeenCalled();
    });
  });

  describe('process - unknown job name', () => {
    it('should log warning and do nothing for unknown job names', async () => {
      await processor.process(makeJob('unknown-job'));

      expect(prisma.checkout.findMany).not.toHaveBeenCalled();
      expect(prisma.checkout.update).not.toHaveBeenCalled();
      expect(inventory.releaseReservation).not.toHaveBeenCalled();
      expect(idempotency.cleanupExpired).not.toHaveBeenCalled();
    });
  });
});
