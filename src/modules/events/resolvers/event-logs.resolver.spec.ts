import { EventLogsResolver } from './event-logs.resolver';
import { EventLogService } from '../services/event-log.service';
import { encodeCursor } from '../../../common/graphql/cursor-page-info.type';

describe('EventLogsResolver', () => {
  let resolver: EventLogsResolver;
  let eventLogService: jest.Mocked<EventLogService>;

  const mockLog = {
    id: 'log-1',
    eventType: 'order.created',
    aggregateType: 'Order',
    aggregateId: 'order-1',
    payload: { orderId: 'order-1', total: 5000 },
    createdAt: new Date('2025-01-01'),
  };

  const mockLog2 = {
    id: 'log-2',
    eventType: 'order.updated',
    aggregateType: 'Order',
    aggregateId: 'order-1',
    payload: { orderId: 'order-1', status: 'SHIPPED' },
    createdAt: new Date('2025-01-02'),
  };

  beforeEach(() => {
    eventLogService = {
      list: jest.fn(),
    } as unknown as jest.Mocked<EventLogService>;

    resolver = new EventLogsResolver(eventLogService);
  });

  // ── eventLogs query ───────────────────────────────────────

  describe('eventLogs', () => {
    it('returns connection with edges, pageInfo, and totalCount', async () => {
      eventLogService.list.mockResolvedValue({
        logs: [mockLog, mockLog2],
        hasNextPage: false,
        hasPreviousPage: false,
        startCursor: encodeCursor('log-1'),
        endCursor: encodeCursor('log-2'),
        totalCount: 2,
      } as never);

      const result = await resolver.eventLogs({
        first: 20,
      } as never);

      expect(result.edges).toHaveLength(2);
      expect(result.edges[0].node).toEqual(mockLog);
      expect(result.edges[0].cursor).toBe(encodeCursor('log-1'));
      expect(result.edges[1].cursor).toBe(encodeCursor('log-2'));
      expect(result.pageInfo).toEqual({
        hasNextPage: false,
        hasPreviousPage: false,
        startCursor: encodeCursor('log-1'),
        endCursor: encodeCursor('log-2'),
      });
      expect(result.totalCount).toBe(2);
    });

    it('clamps first to maximum of 100', async () => {
      eventLogService.list.mockResolvedValue({
        logs: [],
        hasNextPage: false,
        hasPreviousPage: false,
        startCursor: null,
        endCursor: null,
        totalCount: 0,
      } as never);

      await resolver.eventLogs({ first: 200 } as never);

      expect(eventLogService.list).toHaveBeenCalledWith(
        100,
        undefined,
        undefined,
        undefined,
        undefined,
      );
    });

    it('uses default first value of 20', async () => {
      eventLogService.list.mockResolvedValue({
        logs: [],
        hasNextPage: false,
        hasPreviousPage: false,
        startCursor: null,
        endCursor: null,
        totalCount: 0,
      } as never);

      await resolver.eventLogs({} as never);

      expect(eventLogService.list).toHaveBeenCalledWith(
        20,
        undefined,
        undefined,
        undefined,
        undefined,
      );
    });

    it('passes all filter parameters to service', async () => {
      eventLogService.list.mockResolvedValue({
        logs: [],
        hasNextPage: false,
        hasPreviousPage: false,
        startCursor: null,
        endCursor: null,
        totalCount: 0,
      } as never);

      await resolver.eventLogs({
        first: 10,
        after: 'cursor-abc',
        eventType: 'order.created',
        aggregateType: 'Order',
        aggregateId: 'order-1',
      } as never);

      expect(eventLogService.list).toHaveBeenCalledWith(
        10,
        'cursor-abc',
        'order.created',
        'Order',
        'order-1',
      );
    });

    it('returns empty connection when no logs exist', async () => {
      eventLogService.list.mockResolvedValue({
        logs: [],
        hasNextPage: false,
        hasPreviousPage: false,
        startCursor: null,
        endCursor: null,
        totalCount: 0,
      } as never);

      const result = await resolver.eventLogs({ first: 20 } as never);

      expect(result.edges).toEqual([]);
      expect(result.totalCount).toBe(0);
      expect(result.pageInfo.hasNextPage).toBe(false);
    });

    it('encodes cursors using encodeCursor utility', async () => {
      eventLogService.list.mockResolvedValue({
        logs: [mockLog],
        hasNextPage: true,
        hasPreviousPage: false,
        startCursor: encodeCursor('log-1'),
        endCursor: encodeCursor('log-1'),
        totalCount: 50,
      } as never);

      const result = await resolver.eventLogs({ first: 1 } as never);

      const expectedCursor = encodeCursor('log-1');
      expect(result.edges[0].cursor).toBe(expectedCursor);
      expect(result.pageInfo.hasNextPage).toBe(true);
    });

    it('correctly handles hasNextPage and hasPreviousPage', async () => {
      eventLogService.list.mockResolvedValue({
        logs: [mockLog],
        hasNextPage: true,
        hasPreviousPage: true,
        startCursor: encodeCursor('log-1'),
        endCursor: encodeCursor('log-1'),
        totalCount: 100,
      } as never);

      const result = await resolver.eventLogs({
        first: 1,
        after: 'some-cursor',
      } as never);

      expect(result.pageInfo.hasNextPage).toBe(true);
      expect(result.pageInfo.hasPreviousPage).toBe(true);
    });
  });
});
