import { EventLogService } from './event-log.service';
import { PrismaService } from '../../../common/database/prisma.service';
import { encodeCursor } from '../../../common/graphql/cursor-page-info.type';

describe('EventLogService', () => {
  let service: EventLogService;
  let prisma: jest.Mocked<PrismaService>;

  const mockEventLog = {
    id: 'log-1',
    eventType: 'order.placed',
    aggregateType: 'order',
    aggregateId: 'order-1',
    actorType: null,
    actorId: null,
    payload: { orderNumber: 'ORD-001' },
    createdAt: new Date('2026-02-28T10:00:00Z'),
  };

  beforeEach(() => {
    prisma = {
      eventLog: {
        create: jest.fn(),
        count: jest.fn(),
        findMany: jest.fn(),
      },
    } as unknown as jest.Mocked<PrismaService>;

    service = new EventLogService(prisma);
  });

  describe('create', () => {
    it('should call prisma.eventLog.create with correct data', async () => {
      (prisma.eventLog.create as jest.Mock).mockResolvedValue(mockEventLog);

      const data = {
        eventType: 'order.placed',
        aggregateType: 'order',
        aggregateId: 'order-1',
        payload: { orderNumber: 'ORD-001' },
      };

      const result = await service.create(data);

      expect(prisma.eventLog.create).toHaveBeenCalledWith({
        data: {
          eventType: 'order.placed',
          aggregateType: 'order',
          aggregateId: 'order-1',
          actorType: undefined,
          actorId: undefined,
          payload: { orderNumber: 'ORD-001' },
        },
      });
      expect(result).toEqual(mockEventLog);
    });

    it('should pass actorType and actorId when provided', async () => {
      (prisma.eventLog.create as jest.Mock).mockResolvedValue({
        ...mockEventLog,
        actorType: 'admin',
        actorId: 'admin-1',
      });

      await service.create({
        eventType: 'order.placed',
        aggregateType: 'order',
        aggregateId: 'order-1',
        actorType: 'admin',
        actorId: 'admin-1',
        payload: {},
      });

      expect(prisma.eventLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          actorType: 'admin',
          actorId: 'admin-1',
        }),
      });
    });
  });

  describe('list', () => {
    it('should return paginated results', async () => {
      const logs = [
        { ...mockEventLog, id: 'log-1' },
        { ...mockEventLog, id: 'log-2' },
      ];
      (prisma.eventLog.count as jest.Mock).mockResolvedValue(2);
      (prisma.eventLog.findMany as jest.Mock).mockResolvedValue(logs);

      const result = await service.list();

      expect(prisma.eventLog.count).toHaveBeenCalledWith({ where: {} });
      expect(prisma.eventLog.findMany).toHaveBeenCalledWith({
        where: {},
        orderBy: { createdAt: 'desc' },
        take: 21,
      });
      expect(result.logs).toEqual(logs);
      expect(result.totalCount).toBe(2);
      expect(result.hasNextPage).toBe(false);
      expect(result.hasPreviousPage).toBe(false);
      expect(result.startCursor).toBe(encodeCursor('log-1'));
      expect(result.endCursor).toBe(encodeCursor('log-2'));
    });

    it('should filter by eventType when provided', async () => {
      (prisma.eventLog.count as jest.Mock).mockResolvedValue(0);
      (prisma.eventLog.findMany as jest.Mock).mockResolvedValue([]);

      await service.list(20, undefined, 'order.placed');

      expect(prisma.eventLog.count).toHaveBeenCalledWith({
        where: { eventType: 'order.placed' },
      });
    });

    it('should filter by aggregateType and aggregateId', async () => {
      (prisma.eventLog.count as jest.Mock).mockResolvedValue(0);
      (prisma.eventLog.findMany as jest.Mock).mockResolvedValue([]);

      await service.list(20, undefined, undefined, 'order', 'order-1');

      expect(prisma.eventLog.count).toHaveBeenCalledWith({
        where: { aggregateType: 'order', aggregateId: 'order-1' },
      });
    });

    it('should handle cursor pagination', async () => {
      const cursor = encodeCursor('log-5');
      const logs = [{ ...mockEventLog, id: 'log-6' }];
      (prisma.eventLog.count as jest.Mock).mockResolvedValue(10);
      (prisma.eventLog.findMany as jest.Mock).mockResolvedValue(logs);

      const result = await service.list(20, cursor);

      expect(prisma.eventLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          cursor: { id: 'log-5' },
          skip: 1,
        }),
      );
      expect(result.hasPreviousPage).toBe(true);
    });

    it('should detect hasNextPage when more results exist', async () => {
      const logs = Array.from({ length: 3 }, (_, i) => ({
        ...mockEventLog,
        id: `log-${i + 1}`,
      }));
      (prisma.eventLog.count as jest.Mock).mockResolvedValue(5);
      (prisma.eventLog.findMany as jest.Mock).mockResolvedValue(logs);

      const result = await service.list(2);

      expect(result.hasNextPage).toBe(true);
      expect(result.logs).toHaveLength(2);
    });

    it('should return null cursors when no results', async () => {
      (prisma.eventLog.count as jest.Mock).mockResolvedValue(0);
      (prisma.eventLog.findMany as jest.Mock).mockResolvedValue([]);

      const result = await service.list();

      expect(result.startCursor).toBeNull();
      expect(result.endCursor).toBeNull();
    });
  });
});
