import { OrdersResolver } from './orders.resolver';
import { OrdersService } from '../services/orders.service';
import { OrderStateError } from '../../../common/errors/order-state.error';
import { encodeCursor } from '../../../common/graphql/cursor-page-info.type';

describe('OrdersResolver', () => {
  let resolver: OrdersResolver;
  let ordersService: jest.Mocked<OrdersService>;

  const mockUser = { id: 'user-1', email: 'admin@example.com' };

  const mockOrder = {
    id: 'order-1',
    customerId: 'user-1',
    orderNumber: 'ORD-001',
    status: 'PLACED',
    grandTotal: 5000,
    currencyCode: 'USD',
    items: [],
  };

  const mockOrderConnection = {
    orders: [mockOrder],
    hasNextPage: false,
    hasPreviousPage: false,
    startCursor: 'cursor-1',
    endCursor: 'cursor-1',
    totalCount: 1,
  };

  beforeEach(() => {
    ordersService = {
      findById: jest.fn(),
      findByCustomer: jest.fn(),
      adminList: jest.fn(),
      cancel: jest.fn(),
      create: jest.fn(),
    } as unknown as jest.Mocked<OrdersService>;

    resolver = new OrdersResolver(ordersService);
  });

  // ── order query ───────────────────────────────────────────

  describe('order', () => {
    it('returns order belonging to current user', async () => {
      ordersService.findById.mockResolvedValue(mockOrder as never);

      const result = await resolver.order('order-1', mockUser);

      expect(ordersService.findById).toHaveBeenCalledWith('order-1', undefined);
      expect(result).toEqual(mockOrder);
    });

    it('returns null when order belongs to different user', async () => {
      const otherOrder = { ...mockOrder, customerId: 'user-2' };
      ordersService.findById.mockResolvedValue(otherOrder as never);

      const result = await resolver.order('order-1', mockUser);

      expect(result).toBeNull();
    });

    it('returns null when order not found', async () => {
      ordersService.findById.mockResolvedValue(null);

      const result = await resolver.order('missing', mockUser);

      expect(result).toBeNull();
    });
  });

  // ── orders query ──────────────────────────────────────────

  describe('orders', () => {
    it('returns connection with edges, pageInfo and totalCount', async () => {
      ordersService.findByCustomer.mockResolvedValue(mockOrderConnection as never);

      const result = await resolver.orders(mockUser, 20, undefined, undefined);

      expect(ordersService.findByCustomer).toHaveBeenCalledWith(
        'user-1',
        20,
        undefined,
        undefined,
        undefined,
      );
      expect(result.edges).toHaveLength(1);
      expect(result.edges[0].cursor).toBe(encodeCursor('order-1'));
      expect(result.pageInfo.hasNextPage).toBe(false);
      expect(result.totalCount).toBe(1);
    });

    it('clamps first to maximum of 100', async () => {
      ordersService.findByCustomer.mockResolvedValue({
        ...mockOrderConnection,
        orders: [],
        totalCount: 0,
      } as never);

      await resolver.orders(mockUser, 200, undefined, undefined);

      expect(ordersService.findByCustomer).toHaveBeenCalledWith(
        'user-1',
        100,
        undefined,
        undefined,
        undefined,
      );
    });

    it('passes after cursor and status filter', async () => {
      ordersService.findByCustomer.mockResolvedValue({
        ...mockOrderConnection,
        orders: [],
        totalCount: 0,
      } as never);

      await resolver.orders(mockUser, 10, 'cursor-abc', 'PLACED' as never);

      expect(ordersService.findByCustomer).toHaveBeenCalledWith(
        'user-1',
        10,
        'cursor-abc',
        'PLACED',
        undefined,
      );
    });
  });

  // ── adminOrders query ─────────────────────────────────────

  describe('adminOrders', () => {
    it('returns connection from adminList', async () => {
      ordersService.adminList.mockResolvedValue(mockOrderConnection as never);

      const result = await resolver.adminOrders({
        first: 20,
      } as never);

      expect(ordersService.adminList).toHaveBeenCalled();
      expect(result.edges).toHaveLength(1);
      expect(result.totalCount).toBe(1);
    });

    it('clamps first to maximum of 100', async () => {
      ordersService.adminList.mockResolvedValue({
        ...mockOrderConnection,
        orders: [],
        totalCount: 0,
      } as never);

      await resolver.adminOrders({ first: 500 } as never);

      expect(ordersService.adminList).toHaveBeenCalledWith(
        100,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
      );
    });

    it('passes all filter parameters', async () => {
      ordersService.adminList.mockResolvedValue({
        ...mockOrderConnection,
        orders: [],
        totalCount: 0,
      } as never);

      const dateFrom = new Date('2026-01-01');
      const dateTo = new Date('2026-12-31');

      await resolver.adminOrders({
        first: 10,
        after: 'abc',
        status: 'PAID',
        dateFrom,
        dateTo,
      } as never);

      expect(ordersService.adminList).toHaveBeenCalledWith(
        10,
        'abc',
        'PAID',
        dateFrom,
        dateTo,
        undefined,
      );
    });
  });

  // ── cancelOrder mutation ──────────────────────────────────

  describe('cancelOrder', () => {
    it('returns cancelled order on valid input', async () => {
      const cancelled = { ...mockOrder, status: 'CANCELLED' };
      ordersService.cancel.mockResolvedValue(cancelled as never);

      const result = await resolver.cancelOrder(
        {
          orderId: '550e8400-e29b-41d4-a716-446655440000',
          reason: 'Customer request',
        } as never,
        mockUser,
      );

      expect(result).toEqual(
        expect.objectContaining({
          order: expect.objectContaining({ status: 'CANCELLED' }),
        }),
      );
    });

    it('returns validation error for non-UUID orderId', async () => {
      const result = await resolver.cancelOrder(
        { orderId: 'not-a-uuid', reason: 'test' } as never,
        mockUser,
      );

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Validation failed',
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([expect.objectContaining({ field: 'orderId' })]),
        }),
      );
      expect(ordersService.cancel).not.toHaveBeenCalled();
    });

    it('returns ORDER_STATE_ERROR on OrderStateError', async () => {
      ordersService.cancel.mockRejectedValue(
        new OrderStateError('Cannot cancel order in COMPLETED status', 'COMPLETED', [
          'PARTIALLY_REFUNDED',
        ]),
      );

      const result = await resolver.cancelOrder(
        {
          orderId: '550e8400-e29b-41d4-a716-446655440000',
          reason: 'test',
        } as never,
        mockUser,
      );

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Cannot cancel order in COMPLETED status',
          code: 'ORDER_STATE_ERROR',
          currentStatus: 'COMPLETED',
          allowedTransitions: ['PARTIALLY_REFUNDED'],
        }),
      );
    });

    it('passes user email to service', async () => {
      ordersService.cancel.mockResolvedValue(mockOrder as never);

      await resolver.cancelOrder(
        {
          orderId: '550e8400-e29b-41d4-a716-446655440000',
        } as never,
        mockUser,
      );

      expect(ordersService.cancel).toHaveBeenCalledWith(
        '550e8400-e29b-41d4-a716-446655440000',
        undefined,
        'admin@example.com',
        undefined,
      );
    });

    it('rethrows non-OrderStateError', async () => {
      ordersService.cancel.mockRejectedValue(new Error('DB down'));

      await expect(
        resolver.cancelOrder(
          {
            orderId: '550e8400-e29b-41d4-a716-446655440000',
          } as never,
          mockUser,
        ),
      ).rejects.toThrow('DB down');
    });
  });
});
