import { EventOutboxService } from './event-outbox.service';
import { PrismaService } from '../../../common/database/prisma.service';

describe('EventOutboxService', () => {
  let service: EventOutboxService;
  let prisma: jest.Mocked<PrismaService>;
  let mockTx: Record<string, Record<string, jest.Mock>>;

  const mockOutboxEvent = {
    id: 'outbox-1',
    aggregateType: 'order',
    aggregateId: 'order-1',
    eventType: 'order.placed',
    eventVersion: 1,
    payload: { orderNumber: 'ORD-001' },
    status: 'PENDING',
    attempts: 0,
    lastError: null,
    publishedAt: null,
    createdAt: new Date('2026-02-28T10:00:00Z'),
    updatedAt: new Date('2026-02-28T10:00:00Z'),
  };

  beforeEach(() => {
    mockTx = {
      eventOutbox: {
        create: jest.fn(),
      },
    };

    prisma = {
      eventOutbox: {
        updateMany: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
        findUnique: jest.fn(),
      },
    } as unknown as jest.Mocked<PrismaService>;

    service = new EventOutboxService(prisma);
  });

  describe('create', () => {
    it('should call tx.eventOutbox.create with correct data', async () => {
      mockTx.eventOutbox.create.mockResolvedValue(mockOutboxEvent);

      const data = {
        aggregateType: 'order',
        aggregateId: 'order-1',
        eventType: 'order.placed',
        payload: { orderNumber: 'ORD-001' },
      };

      const result = await service.create(mockTx as any, data);

      expect(mockTx.eventOutbox.create).toHaveBeenCalledWith({
        data: {
          aggregateType: 'order',
          aggregateId: 'order-1',
          eventType: 'order.placed',
          eventVersion: 1,
          payload: { orderNumber: 'ORD-001' },
          status: 'PENDING',
        },
      });
      expect(result).toEqual(mockOutboxEvent);
    });

    it('should use provided eventVersion when specified', async () => {
      mockTx.eventOutbox.create.mockResolvedValue({ ...mockOutboxEvent, eventVersion: 2 });

      await service.create(mockTx as any, {
        aggregateType: 'order',
        aggregateId: 'order-1',
        eventType: 'order.placed',
        eventVersion: 2,
        payload: {},
      });

      expect(mockTx.eventOutbox.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ eventVersion: 2 }),
      });
    });
  });

  describe('claimPendingBatch', () => {
    it('should call updateMany PENDING to PROCESSING then findMany', async () => {
      const claimedEvents = [mockOutboxEvent];
      (prisma.eventOutbox.updateMany as jest.Mock).mockResolvedValue({ count: 1 });
      (prisma.eventOutbox.findMany as jest.Mock).mockResolvedValue(claimedEvents);

      const result = await service.claimPendingBatch(50);

      expect(prisma.eventOutbox.updateMany).toHaveBeenCalledWith({
        where: { status: 'PENDING' },
        data: {
          status: 'PROCESSING',
          updatedAt: expect.any(Date),
        },
      });
      expect(prisma.eventOutbox.findMany).toHaveBeenCalledWith({
        where: {
          status: 'PROCESSING',
          updatedAt: expect.any(Date),
        },
        orderBy: { createdAt: 'asc' },
        take: 50,
      });
      expect(result).toEqual(claimedEvents);
    });

    it('should use default batch size of 50', async () => {
      (prisma.eventOutbox.updateMany as jest.Mock).mockResolvedValue({ count: 0 });
      (prisma.eventOutbox.findMany as jest.Mock).mockResolvedValue([]);

      await service.claimPendingBatch();

      expect(prisma.eventOutbox.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 50 }),
      );
    });
  });

  describe('markPublished', () => {
    it('should set status to PUBLISHED and publishedAt', async () => {
      (prisma.eventOutbox.update as jest.Mock).mockResolvedValue({
        ...mockOutboxEvent,
        status: 'PUBLISHED',
      });

      await service.markPublished('outbox-1');

      expect(prisma.eventOutbox.update).toHaveBeenCalledWith({
        where: { id: 'outbox-1' },
        data: {
          status: 'PUBLISHED',
          publishedAt: expect.any(Date),
        },
      });
    });
  });

  describe('markFailed', () => {
    it('should increment attempts and set lastError, staying PENDING when attempts < 5', async () => {
      (prisma.eventOutbox.findUnique as jest.Mock).mockResolvedValue({
        ...mockOutboxEvent,
        attempts: 2,
      });
      (prisma.eventOutbox.update as jest.Mock).mockResolvedValue({});

      await service.markFailed('outbox-1', 'Connection timeout');

      expect(prisma.eventOutbox.update).toHaveBeenCalledWith({
        where: { id: 'outbox-1' },
        data: {
          status: 'PENDING',
          attempts: 3,
          lastError: 'Connection timeout',
        },
      });
    });

    it('should set status to FAILED when attempts reach 5', async () => {
      (prisma.eventOutbox.findUnique as jest.Mock).mockResolvedValue({
        ...mockOutboxEvent,
        attempts: 4,
      });
      (prisma.eventOutbox.update as jest.Mock).mockResolvedValue({});

      await service.markFailed('outbox-1', 'Final failure');

      expect(prisma.eventOutbox.update).toHaveBeenCalledWith({
        where: { id: 'outbox-1' },
        data: {
          status: 'FAILED',
          attempts: 5,
          lastError: 'Final failure',
        },
      });
    });

    it('should do nothing when event is not found', async () => {
      (prisma.eventOutbox.findUnique as jest.Mock).mockResolvedValue(null);

      await service.markFailed('missing-id', 'some error');

      expect(prisma.eventOutbox.update).not.toHaveBeenCalled();
    });
  });
});
