import { ReturnsService } from './returns.service';
import { PrismaService } from '../../../common/database/prisma.service';
import { ReturnStateError } from '../../../common/errors/return-state.error';
import { NotFoundError } from '../../../common/errors/not-found.error';
import { ValidationError } from '../../../common/errors/validation.error';
import { EventOutboxService } from '../../events/services/event-outbox.service';
import { encodeCursor, decodeCursor } from '../../../common/graphql/cursor-page-info.type';

describe('ReturnsService', () => {
  let service: ReturnsService;
  let prisma: jest.Mocked<PrismaService>;
  let outboxService: jest.Mocked<EventOutboxService>;
  let mockTx: Record<string, Record<string, jest.Mock>>;

  const mockOrder = {
    id: 'order-1',
    status: 'FULFILLED',
    salesChannelId: 'channel-1',
    items: [
      { id: 'oi-1', orderId: 'order-1', variantId: 'var-1', quantity: 5 },
      { id: 'oi-2', orderId: 'order-1', variantId: 'var-2', quantity: 3 },
    ],
  };

  const mockReturnRequest = {
    id: 'ret-1',
    orderId: 'order-1',
    customerId: 'cust-1',
    status: 'REQUESTED',
    reason: 'Defective product',
    adminNotes: null,
    refundAmount: null,
    currencyCode: null,
    items: [
      {
        id: 'ri-1',
        returnRequestId: 'ret-1',
        orderItemId: 'oi-1',
        quantity: 2,
        reason: 'DEFECTIVE',
      },
    ],
    shipment: null,
    createdAt: new Date('2026-02-28T10:00:00Z'),
    updatedAt: new Date('2026-02-28T10:00:00Z'),
  };

  const mockReturnWithShipment = {
    ...mockReturnRequest,
    status: 'ITEMS_SHIPPED',
    shipment: {
      id: 'ship-1',
      returnRequestId: 'ret-1',
      carrier: 'FedEx',
      trackingNumber: 'TRACK123',
      shippedAt: new Date('2026-02-28T12:00:00Z'),
      receivedAt: null,
    },
  };

  beforeEach(() => {
    mockTx = {
      order: { findUnique: jest.fn() },
      returnRequest: {
        findUnique: jest.fn(),
        create: jest.fn(),
        updateMany: jest.fn(),
        findUniqueOrThrow: jest.fn(),
      },
      returnItem: { aggregate: jest.fn() },
      returnShipment: { create: jest.fn(), update: jest.fn() },
      eventOutbox: { create: jest.fn() },
    };

    prisma = {
      $transaction: jest.fn((cb: (tx: typeof mockTx) => Promise<unknown>) => cb(mockTx)),
      returnRequest: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
      },
    } as unknown as jest.Mocked<PrismaService>;

    outboxService = {
      create: jest.fn().mockResolvedValue({ id: 'outbox-1' }),
    } as unknown as jest.Mocked<EventOutboxService>;

    service = new ReturnsService(prisma, outboxService);
  });

  // ── createReturnRequest ──────────────────────────────────────

  describe('createReturnRequest', () => {
    const createData = {
      orderId: 'order-1',
      customerId: 'cust-1',
      reason: 'Defective product',
      items: [{ orderItemId: 'oi-1', quantity: 2, reason: 'DEFECTIVE', note: 'Broken on arrival' }],
    };

    it('should create a return request successfully', async () => {
      mockTx.order.findUnique.mockResolvedValue(mockOrder);
      mockTx.returnItem.aggregate.mockResolvedValue({ _sum: { quantity: 0 } });
      mockTx.returnRequest.create.mockResolvedValue(mockReturnRequest);

      const result = await service.createReturnRequest(createData);

      expect(mockTx.order.findUnique).toHaveBeenCalledWith({
        where: { id: 'order-1' },
        include: { items: true },
      });
      expect(mockTx.returnRequest.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          orderId: 'order-1',
          customerId: 'cust-1',
          status: 'REQUESTED',
          reason: 'Defective product',
        }),
        include: { items: true, shipment: true },
      });
      expect(result).toEqual(mockReturnRequest);
    });

    it('should throw NotFoundError when order does not exist', async () => {
      mockTx.order.findUnique.mockResolvedValue(null);

      await expect(service.createReturnRequest(createData)).rejects.toThrow(NotFoundError);
      await expect(service.createReturnRequest(createData)).rejects.toThrow(
        'Order with id order-1 not found',
      );

      expect(mockTx.returnRequest.create).not.toHaveBeenCalled();
    });

    it('should throw ValidationError when order status is not returnable', async () => {
      const nonReturnableOrder = { ...mockOrder, status: 'PLACED' };
      mockTx.order.findUnique.mockResolvedValue(nonReturnableOrder);

      await expect(service.createReturnRequest(createData)).rejects.toThrow(ValidationError);

      expect(mockTx.returnRequest.create).not.toHaveBeenCalled();
    });

    it('should throw ValidationError for order with CANCELLED status', async () => {
      const cancelledOrder = { ...mockOrder, status: 'CANCELLED' };
      mockTx.order.findUnique.mockResolvedValue(cancelledOrder);

      try {
        await service.createReturnRequest(createData);
        fail('Expected ValidationError to be thrown');
      } catch (error) {
        expect(error).toBeInstanceOf(ValidationError);
        const valError = error as ValidationError;
        expect(valError.fields).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              field: 'orderId',
              message: expect.stringContaining('CANCELLED'),
            }),
          ]),
        );
      }
    });

    it('should throw ValidationError when item is not in order', async () => {
      const invalidData = {
        ...createData,
        items: [{ orderItemId: 'non-existent-item', quantity: 1, reason: 'DEFECTIVE' }],
      };

      mockTx.order.findUnique.mockResolvedValue(mockOrder);

      try {
        await service.createReturnRequest(invalidData);
        fail('Expected ValidationError to be thrown');
      } catch (error) {
        expect(error).toBeInstanceOf(ValidationError);
        const valError = error as ValidationError;
        expect(valError.fields[0].message).toContain('non-existent-item');
        expect(valError.fields[0].field).toBe('items');
      }

      expect(mockTx.returnRequest.create).not.toHaveBeenCalled();
    });

    it('should throw ValidationError when return quantity exceeds available', async () => {
      const excessData = {
        ...createData,
        items: [{ orderItemId: 'oi-1', quantity: 10, reason: 'DEFECTIVE' }],
      };

      mockTx.order.findUnique.mockResolvedValue(mockOrder);
      mockTx.returnItem.aggregate.mockResolvedValue({ _sum: { quantity: 0 } });

      try {
        await service.createReturnRequest(excessData);
        fail('Expected ValidationError to be thrown');
      } catch (error) {
        expect(error).toBeInstanceOf(ValidationError);
        const valError = error as ValidationError;
        expect(valError.fields[0].message).toContain('Cannot return 10');
      }
    });

    it('should account for already-returned quantities when validating', async () => {
      mockTx.order.findUnique.mockResolvedValue(mockOrder);
      mockTx.returnItem.aggregate.mockResolvedValue({ _sum: { quantity: 4 } });

      const data = {
        ...createData,
        items: [{ orderItemId: 'oi-1', quantity: 2, reason: 'DEFECTIVE' }],
      };

      try {
        await service.createReturnRequest(data);
        fail('Expected ValidationError to be thrown');
      } catch (error) {
        expect(error).toBeInstanceOf(ValidationError);
        const valError = error as ValidationError;
        expect(valError.fields[0].message).toContain('only 1 remaining');
      }
    });

    it('should emit return.requested event via outbox', async () => {
      mockTx.order.findUnique.mockResolvedValue(mockOrder);
      mockTx.returnItem.aggregate.mockResolvedValue({ _sum: { quantity: 0 } });
      mockTx.returnRequest.create.mockResolvedValue(mockReturnRequest);

      await service.createReturnRequest(createData);

      expect(outboxService.create).toHaveBeenCalledWith(mockTx, {
        eventType: 'return.requested',
        aggregateType: 'return',
        aggregateId: 'ret-1',
        payload: expect.objectContaining({
          returnRequestId: 'ret-1',
          orderId: 'order-1',
          customerId: 'cust-1',
          itemCount: 1,
        }),
      });
    });

    it('should include salesChannelId from order in return request creation', async () => {
      mockTx.order.findUnique.mockResolvedValue(mockOrder);
      mockTx.returnItem.aggregate.mockResolvedValue({ _sum: { quantity: 0 } });
      mockTx.returnRequest.create.mockResolvedValue(mockReturnRequest);

      await service.createReturnRequest(createData);

      expect(mockTx.returnRequest.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            salesChannelId: 'channel-1',
          }),
        }),
      );
    });

    it('should include salesChannelId in return.requested event payload', async () => {
      mockTx.order.findUnique.mockResolvedValue(mockOrder);
      mockTx.returnItem.aggregate.mockResolvedValue({ _sum: { quantity: 0 } });
      mockTx.returnRequest.create.mockResolvedValue(mockReturnRequest);

      await service.createReturnRequest(createData);

      expect(outboxService.create).toHaveBeenCalledWith(
        mockTx,
        expect.objectContaining({
          eventType: 'return.requested',
          payload: expect.objectContaining({
            salesChannelId: 'channel-1',
          }),
        }),
      );
    });

    it('should set salesChannelId to null in event payload when order has no channel', async () => {
      const orderWithoutChannel = { ...mockOrder, salesChannelId: null };
      mockTx.order.findUnique.mockResolvedValue(orderWithoutChannel);
      mockTx.returnItem.aggregate.mockResolvedValue({ _sum: { quantity: 0 } });
      mockTx.returnRequest.create.mockResolvedValue(mockReturnRequest);

      await service.createReturnRequest(createData);

      expect(outboxService.create).toHaveBeenCalledWith(
        mockTx,
        expect.objectContaining({
          payload: expect.objectContaining({
            salesChannelId: null,
          }),
        }),
      );
    });

    it('should run within a transaction', async () => {
      mockTx.order.findUnique.mockResolvedValue(mockOrder);
      mockTx.returnItem.aggregate.mockResolvedValue({ _sum: { quantity: 0 } });
      mockTx.returnRequest.create.mockResolvedValue(mockReturnRequest);

      await service.createReturnRequest(createData);

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    });
  });

  // ── transitionStatus ─────────────────────────────────────────

  describe('transitionStatus', () => {
    it('should transition from REQUESTED to APPROVED', async () => {
      const requested = { ...mockReturnRequest, status: 'REQUESTED' };
      const approved = { ...mockReturnRequest, status: 'APPROVED' };

      mockTx.returnRequest.findUnique.mockResolvedValue(requested);
      mockTx.returnRequest.updateMany.mockResolvedValue({ count: 1 });
      mockTx.returnRequest.findUniqueOrThrow.mockResolvedValue(approved);

      const result = await service.transitionStatus('ret-1', 'APPROVED' as never, 'Looks valid');

      expect(mockTx.returnRequest.updateMany).toHaveBeenCalledWith({
        where: { id: 'ret-1', status: 'REQUESTED' },
        data: { status: 'APPROVED', adminNotes: 'Looks valid' },
      });
      expect(result).toEqual(approved);
    });

    it('should transition from REQUESTED to REJECTED', async () => {
      const requested = { ...mockReturnRequest, status: 'REQUESTED' };
      const rejected = { ...mockReturnRequest, status: 'REJECTED' };

      mockTx.returnRequest.findUnique.mockResolvedValue(requested);
      mockTx.returnRequest.updateMany.mockResolvedValue({ count: 1 });
      mockTx.returnRequest.findUniqueOrThrow.mockResolvedValue(rejected);

      const result = await service.transitionStatus('ret-1', 'REJECTED' as never);

      expect(result).toEqual(rejected);
    });

    it('should transition from REQUESTED to CANCELLED', async () => {
      const requested = { ...mockReturnRequest, status: 'REQUESTED' };
      const cancelled = { ...mockReturnRequest, status: 'CANCELLED' };

      mockTx.returnRequest.findUnique.mockResolvedValue(requested);
      mockTx.returnRequest.updateMany.mockResolvedValue({ count: 1 });
      mockTx.returnRequest.findUniqueOrThrow.mockResolvedValue(cancelled);

      const result = await service.transitionStatus('ret-1', 'CANCELLED' as never);

      expect(result).toEqual(cancelled);
    });

    it('should transition from APPROVED to ITEMS_SHIPPED', async () => {
      const approved = { ...mockReturnRequest, status: 'APPROVED' };
      const shipped = { ...mockReturnRequest, status: 'ITEMS_SHIPPED' };

      mockTx.returnRequest.findUnique.mockResolvedValue(approved);
      mockTx.returnRequest.updateMany.mockResolvedValue({ count: 1 });
      mockTx.returnRequest.findUniqueOrThrow.mockResolvedValue(shipped);

      const result = await service.transitionStatus('ret-1', 'ITEMS_SHIPPED' as never);

      expect(result).toEqual(shipped);
    });

    it('should transition from ITEMS_SHIPPED to ITEMS_RECEIVED', async () => {
      const shipped = { ...mockReturnRequest, status: 'ITEMS_SHIPPED' };
      const received = { ...mockReturnRequest, status: 'ITEMS_RECEIVED' };

      mockTx.returnRequest.findUnique.mockResolvedValue(shipped);
      mockTx.returnRequest.updateMany.mockResolvedValue({ count: 1 });
      mockTx.returnRequest.findUniqueOrThrow.mockResolvedValue(received);

      const result = await service.transitionStatus('ret-1', 'ITEMS_RECEIVED' as never);

      expect(result).toEqual(received);
    });

    it('should transition from ITEMS_RECEIVED to INSPECTING', async () => {
      const received = { ...mockReturnRequest, status: 'ITEMS_RECEIVED' };
      const inspecting = { ...mockReturnRequest, status: 'INSPECTING' };

      mockTx.returnRequest.findUnique.mockResolvedValue(received);
      mockTx.returnRequest.updateMany.mockResolvedValue({ count: 1 });
      mockTx.returnRequest.findUniqueOrThrow.mockResolvedValue(inspecting);

      const result = await service.transitionStatus('ret-1', 'INSPECTING' as never);

      expect(result).toEqual(inspecting);
    });

    it('should transition from INSPECTING to REFUND_ISSUED', async () => {
      const inspecting = { ...mockReturnRequest, status: 'INSPECTING' };
      const refunded = { ...mockReturnRequest, status: 'REFUND_ISSUED' };

      mockTx.returnRequest.findUnique.mockResolvedValue(inspecting);
      mockTx.returnRequest.updateMany.mockResolvedValue({ count: 1 });
      mockTx.returnRequest.findUniqueOrThrow.mockResolvedValue(refunded);

      const result = await service.transitionStatus('ret-1', 'REFUND_ISSUED' as never);

      expect(result).toEqual(refunded);
    });

    it('should throw ReturnStateError for invalid transition', async () => {
      const requested = { ...mockReturnRequest, status: 'REQUESTED' };
      mockTx.returnRequest.findUnique.mockResolvedValue(requested);

      try {
        await service.transitionStatus('ret-1', 'ITEMS_SHIPPED' as never);
        fail('Expected ReturnStateError to be thrown');
      } catch (error) {
        expect(error).toBeInstanceOf(ReturnStateError);
        const stateError = error as ReturnStateError;
        expect(stateError.currentStatus).toBe('REQUESTED');
        expect(stateError.allowedTransitions).toEqual(['APPROVED', 'REJECTED', 'CANCELLED']);
        expect(stateError.message).toBe('Cannot transition return from REQUESTED to ITEMS_SHIPPED');
      }

      expect(mockTx.returnRequest.updateMany).not.toHaveBeenCalled();
    });

    it('should throw ReturnStateError for terminal state REFUND_ISSUED', async () => {
      const refunded = { ...mockReturnRequest, status: 'REFUND_ISSUED' };
      mockTx.returnRequest.findUnique.mockResolvedValue(refunded);

      await expect(service.transitionStatus('ret-1', 'CANCELLED' as never)).rejects.toThrow(
        ReturnStateError,
      );

      expect(mockTx.returnRequest.updateMany).not.toHaveBeenCalled();
    });

    it('should throw ReturnStateError for terminal state CANCELLED', async () => {
      const cancelled = { ...mockReturnRequest, status: 'CANCELLED' };
      mockTx.returnRequest.findUnique.mockResolvedValue(cancelled);

      await expect(service.transitionStatus('ret-1', 'APPROVED' as never)).rejects.toThrow(
        ReturnStateError,
      );

      expect(mockTx.returnRequest.updateMany).not.toHaveBeenCalled();
    });

    it('should throw ReturnStateError for terminal state REJECTED', async () => {
      const rejected = { ...mockReturnRequest, status: 'REJECTED' };
      mockTx.returnRequest.findUnique.mockResolvedValue(rejected);

      await expect(service.transitionStatus('ret-1', 'APPROVED' as never)).rejects.toThrow(
        ReturnStateError,
      );

      expect(mockTx.returnRequest.updateMany).not.toHaveBeenCalled();
    });

    it('should throw ReturnStateError on concurrent modification (count === 0)', async () => {
      const requested = { ...mockReturnRequest, status: 'REQUESTED' };
      mockTx.returnRequest.findUnique.mockResolvedValue(requested);
      mockTx.returnRequest.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.transitionStatus('ret-1', 'APPROVED' as never)).rejects.toThrow(
        ReturnStateError,
      );
      await expect(service.transitionStatus('ret-1', 'APPROVED' as never)).rejects.toThrow(
        'Return request status changed concurrently',
      );
    });

    it('should throw NotFoundError when return request does not exist', async () => {
      mockTx.returnRequest.findUnique.mockResolvedValue(null);

      await expect(service.transitionStatus('missing-id', 'APPROVED' as never)).rejects.toThrow(
        NotFoundError,
      );
    });

    it('should emit event via outbox for mapped transitions', async () => {
      const requested = { ...mockReturnRequest, status: 'REQUESTED' };
      const approved = { ...mockReturnRequest, status: 'APPROVED' };

      mockTx.returnRequest.findUnique.mockResolvedValue(requested);
      mockTx.returnRequest.updateMany.mockResolvedValue({ count: 1 });
      mockTx.returnRequest.findUniqueOrThrow.mockResolvedValue(approved);

      await service.transitionStatus('ret-1', 'APPROVED' as never);

      expect(outboxService.create).toHaveBeenCalledWith(mockTx, {
        eventType: 'return.approved',
        aggregateType: 'return',
        aggregateId: 'ret-1',
        payload: expect.objectContaining({
          returnRequestId: 'ret-1',
          orderId: 'order-1',
          fromStatus: 'REQUESTED',
          toStatus: 'APPROVED',
        }),
      });
    });

    it('should include outcome in payload for REFUND_ISSUED', async () => {
      const inspecting = { ...mockReturnRequest, status: 'INSPECTING' };
      mockTx.returnRequest.findUnique.mockResolvedValue(inspecting);
      mockTx.returnRequest.updateMany.mockResolvedValue({ count: 1 });
      mockTx.returnRequest.findUniqueOrThrow.mockResolvedValue({
        ...mockReturnRequest,
        status: 'REFUND_ISSUED',
      });

      await service.transitionStatus('ret-1', 'REFUND_ISSUED' as never);

      expect(outboxService.create).toHaveBeenCalledWith(
        mockTx,
        expect.objectContaining({
          eventType: 'return.closed',
          payload: expect.objectContaining({ outcome: 'refunded' }),
        }),
      );
    });

    it('should include outcome in payload for REJECTED', async () => {
      const requested = { ...mockReturnRequest, status: 'REQUESTED' };
      mockTx.returnRequest.findUnique.mockResolvedValue(requested);
      mockTx.returnRequest.updateMany.mockResolvedValue({ count: 1 });
      mockTx.returnRequest.findUniqueOrThrow.mockResolvedValue({
        ...mockReturnRequest,
        status: 'REJECTED',
      });

      await service.transitionStatus('ret-1', 'REJECTED' as never);

      expect(outboxService.create).toHaveBeenCalledWith(
        mockTx,
        expect.objectContaining({
          eventType: 'return.closed',
          payload: expect.objectContaining({ outcome: 'rejected' }),
        }),
      );
    });

    it('should include outcome in payload for CANCELLED', async () => {
      const requested = { ...mockReturnRequest, status: 'REQUESTED' };
      mockTx.returnRequest.findUnique.mockResolvedValue(requested);
      mockTx.returnRequest.updateMany.mockResolvedValue({ count: 1 });
      mockTx.returnRequest.findUniqueOrThrow.mockResolvedValue({
        ...mockReturnRequest,
        status: 'CANCELLED',
      });

      await service.transitionStatus('ret-1', 'CANCELLED' as never);

      expect(outboxService.create).toHaveBeenCalledWith(
        mockTx,
        expect.objectContaining({
          eventType: 'return.closed',
          payload: expect.objectContaining({ outcome: 'cancelled' }),
        }),
      );
    });

    it('should not include adminNotes when undefined', async () => {
      const requested = { ...mockReturnRequest, status: 'REQUESTED' };
      const approved = { ...mockReturnRequest, status: 'APPROVED' };

      mockTx.returnRequest.findUnique.mockResolvedValue(requested);
      mockTx.returnRequest.updateMany.mockResolvedValue({ count: 1 });
      mockTx.returnRequest.findUniqueOrThrow.mockResolvedValue(approved);

      await service.transitionStatus('ret-1', 'APPROVED' as never);

      expect(mockTx.returnRequest.updateMany).toHaveBeenCalledWith({
        where: { id: 'ret-1', status: 'REQUESTED' },
        data: { status: 'APPROVED' },
      });
    });

    it('should return fully loaded return after transition', async () => {
      const requested = { ...mockReturnRequest, status: 'REQUESTED' };
      mockTx.returnRequest.findUnique.mockResolvedValue(requested);
      mockTx.returnRequest.updateMany.mockResolvedValue({ count: 1 });
      mockTx.returnRequest.findUniqueOrThrow.mockResolvedValue(mockReturnRequest);

      await service.transitionStatus('ret-1', 'APPROVED' as never);

      expect(mockTx.returnRequest.findUniqueOrThrow).toHaveBeenCalledWith({
        where: { id: 'ret-1' },
        include: { items: true, shipment: true },
      });
    });
  });

  // ── approve / reject / cancel ────────────────────────────────

  describe('approve', () => {
    it('should delegate to transitionStatus with APPROVED', async () => {
      const requested = { ...mockReturnRequest, status: 'REQUESTED' };
      const approved = { ...mockReturnRequest, status: 'APPROVED' };

      mockTx.returnRequest.findUnique.mockResolvedValue(requested);
      mockTx.returnRequest.updateMany.mockResolvedValue({ count: 1 });
      mockTx.returnRequest.findUniqueOrThrow.mockResolvedValue(approved);

      const result = await service.approve('ret-1', 'Approved by admin');

      expect(mockTx.returnRequest.updateMany).toHaveBeenCalledWith({
        where: { id: 'ret-1', status: 'REQUESTED' },
        data: { status: 'APPROVED', adminNotes: 'Approved by admin' },
      });
      expect(result).toEqual(approved);
    });
  });

  describe('reject', () => {
    it('should delegate to transitionStatus with REJECTED', async () => {
      const requested = { ...mockReturnRequest, status: 'REQUESTED' };
      const rejected = { ...mockReturnRequest, status: 'REJECTED' };

      mockTx.returnRequest.findUnique.mockResolvedValue(requested);
      mockTx.returnRequest.updateMany.mockResolvedValue({ count: 1 });
      mockTx.returnRequest.findUniqueOrThrow.mockResolvedValue(rejected);

      const result = await service.reject('ret-1', 'Not eligible');

      expect(mockTx.returnRequest.updateMany).toHaveBeenCalledWith({
        where: { id: 'ret-1', status: 'REQUESTED' },
        data: { status: 'REJECTED', adminNotes: 'Not eligible' },
      });
      expect(result).toEqual(rejected);
    });
  });

  describe('cancel', () => {
    it('should delegate to transitionStatus with CANCELLED', async () => {
      const requested = { ...mockReturnRequest, status: 'REQUESTED' };
      const cancelled = { ...mockReturnRequest, status: 'CANCELLED' };

      mockTx.returnRequest.findUnique.mockResolvedValue(requested);
      mockTx.returnRequest.updateMany.mockResolvedValue({ count: 1 });
      mockTx.returnRequest.findUniqueOrThrow.mockResolvedValue(cancelled);

      const result = await service.cancel('ret-1', 'Customer changed mind');

      expect(mockTx.returnRequest.updateMany).toHaveBeenCalledWith({
        where: { id: 'ret-1', status: 'REQUESTED' },
        data: { status: 'CANCELLED', adminNotes: 'Customer changed mind' },
      });
      expect(result).toEqual(cancelled);
    });
  });

  // ── recordShipment ───────────────────────────────────────────

  describe('recordShipment', () => {
    it('should create shipment record and transition to ITEMS_SHIPPED', async () => {
      const approved = { ...mockReturnRequest, status: 'APPROVED' };
      const shipped = { ...mockReturnRequest, status: 'ITEMS_SHIPPED' };

      mockTx.returnRequest.findUnique.mockResolvedValue(approved);
      mockTx.returnRequest.updateMany.mockResolvedValue({ count: 1 });
      mockTx.returnShipment.create.mockResolvedValue({});
      mockTx.returnRequest.findUniqueOrThrow.mockResolvedValue(shipped);

      const result = await service.recordShipment('ret-1', 'FedEx', 'TRACK123');

      expect(mockTx.returnRequest.updateMany).toHaveBeenCalledWith({
        where: { id: 'ret-1', status: 'APPROVED' },
        data: { status: 'ITEMS_SHIPPED' },
      });
      expect(mockTx.returnShipment.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          returnRequestId: 'ret-1',
          carrier: 'FedEx',
          trackingNumber: 'TRACK123',
        }),
      });
      expect(result).toEqual(shipped);
    });

    it('should throw NotFoundError when return request does not exist', async () => {
      mockTx.returnRequest.findUnique.mockResolvedValue(null);

      await expect(service.recordShipment('missing-id', 'FedEx', 'TRACK123')).rejects.toThrow(
        NotFoundError,
      );
    });

    it('should throw ReturnStateError when status does not allow shipment', async () => {
      const requested = { ...mockReturnRequest, status: 'REQUESTED' };
      mockTx.returnRequest.findUnique.mockResolvedValue(requested);

      await expect(service.recordShipment('ret-1', 'FedEx', 'TRACK123')).rejects.toThrow(
        ReturnStateError,
      );

      expect(mockTx.returnShipment.create).not.toHaveBeenCalled();
    });

    it('should throw ReturnStateError on concurrent modification', async () => {
      const approved = { ...mockReturnRequest, status: 'APPROVED' };
      mockTx.returnRequest.findUnique.mockResolvedValue(approved);
      mockTx.returnRequest.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.recordShipment('ret-1', 'FedEx', 'TRACK123')).rejects.toThrow(
        ReturnStateError,
      );
      await expect(service.recordShipment('ret-1', 'FedEx', 'TRACK123')).rejects.toThrow(
        'Return request status changed concurrently',
      );
    });

    it('should return fully loaded return after recording shipment', async () => {
      const approved = { ...mockReturnRequest, status: 'APPROVED' };
      mockTx.returnRequest.findUnique.mockResolvedValue(approved);
      mockTx.returnRequest.updateMany.mockResolvedValue({ count: 1 });
      mockTx.returnShipment.create.mockResolvedValue({});
      mockTx.returnRequest.findUniqueOrThrow.mockResolvedValue(mockReturnWithShipment);

      await service.recordShipment('ret-1', 'FedEx', 'TRACK123');

      expect(mockTx.returnRequest.findUniqueOrThrow).toHaveBeenCalledWith({
        where: { id: 'ret-1' },
        include: { items: true, shipment: true },
      });
    });
  });

  // ── receiveShipment ──────────────────────────────────────────

  describe('receiveShipment', () => {
    it('should transition to ITEMS_RECEIVED and update shipment receivedAt', async () => {
      const shipped = { ...mockReturnWithShipment, status: 'ITEMS_SHIPPED' };
      const received = { ...mockReturnWithShipment, status: 'ITEMS_RECEIVED' };

      mockTx.returnRequest.findUnique.mockResolvedValue(shipped);
      mockTx.returnRequest.updateMany.mockResolvedValue({ count: 1 });
      mockTx.returnShipment.update.mockResolvedValue({});
      mockTx.returnRequest.findUniqueOrThrow.mockResolvedValue(received);

      const result = await service.receiveShipment('ret-1');

      expect(mockTx.returnRequest.updateMany).toHaveBeenCalledWith({
        where: { id: 'ret-1', status: 'ITEMS_SHIPPED' },
        data: { status: 'ITEMS_RECEIVED' },
      });
      expect(mockTx.returnShipment.update).toHaveBeenCalledWith({
        where: { id: 'ship-1' },
        data: { receivedAt: expect.any(Date) },
      });
      expect(result).toEqual(received);
    });

    it('should emit return.received event', async () => {
      const shipped = { ...mockReturnWithShipment, status: 'ITEMS_SHIPPED' };
      const received = { ...mockReturnWithShipment, status: 'ITEMS_RECEIVED' };

      mockTx.returnRequest.findUnique.mockResolvedValue(shipped);
      mockTx.returnRequest.updateMany.mockResolvedValue({ count: 1 });
      mockTx.returnShipment.update.mockResolvedValue({});
      mockTx.returnRequest.findUniqueOrThrow.mockResolvedValue(received);

      await service.receiveShipment('ret-1');

      expect(outboxService.create).toHaveBeenCalledWith(mockTx, {
        eventType: 'return.received',
        aggregateType: 'return',
        aggregateId: 'ret-1',
        payload: expect.objectContaining({
          returnRequestId: 'ret-1',
          orderId: 'order-1',
        }),
      });
    });

    it('should throw NotFoundError when return request does not exist', async () => {
      mockTx.returnRequest.findUnique.mockResolvedValue(null);

      await expect(service.receiveShipment('missing-id')).rejects.toThrow(NotFoundError);
    });

    it('should throw ReturnStateError when status does not allow receiving', async () => {
      const requested = { ...mockReturnRequest, status: 'REQUESTED' };
      mockTx.returnRequest.findUnique.mockResolvedValue(requested);

      await expect(service.receiveShipment('ret-1')).rejects.toThrow(ReturnStateError);
    });

    it('should throw ReturnStateError on concurrent modification', async () => {
      const shipped = { ...mockReturnWithShipment, status: 'ITEMS_SHIPPED' };
      mockTx.returnRequest.findUnique.mockResolvedValue(shipped);
      mockTx.returnRequest.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.receiveShipment('ret-1')).rejects.toThrow(ReturnStateError);
      await expect(service.receiveShipment('ret-1')).rejects.toThrow(
        'Return request status changed concurrently',
      );
    });

    it('should not call shipment update when no shipment exists', async () => {
      const shippedNoShipment = { ...mockReturnRequest, status: 'ITEMS_SHIPPED', shipment: null };
      const received = { ...mockReturnRequest, status: 'ITEMS_RECEIVED' };

      mockTx.returnRequest.findUnique.mockResolvedValue(shippedNoShipment);
      mockTx.returnRequest.updateMany.mockResolvedValue({ count: 1 });
      mockTx.returnRequest.findUniqueOrThrow.mockResolvedValue(received);

      await service.receiveShipment('ret-1');

      expect(mockTx.returnShipment.update).not.toHaveBeenCalled();
    });
  });

  // ── findById ─────────────────────────────────────────────────

  describe('findById', () => {
    it('should return return request with includes when found', async () => {
      (prisma.returnRequest.findFirst as jest.Mock).mockResolvedValue(mockReturnRequest);

      const result = await service.findById('ret-1');

      expect(prisma.returnRequest.findFirst).toHaveBeenCalledWith({
        where: { id: 'ret-1' },
        include: { items: true, shipment: true },
      });
      expect(result).toEqual(mockReturnRequest);
    });

    it('should return null when return request is not found', async () => {
      (prisma.returnRequest.findFirst as jest.Mock).mockResolvedValue(null);

      const result = await service.findById('missing-id');

      expect(result).toBeNull();
    });

    it('should filter by salesChannelId when channelId provided in findById', async () => {
      (prisma.returnRequest.findFirst as jest.Mock).mockResolvedValue(mockReturnRequest);

      await service.findById('ret-1', 'channel-1');

      expect(prisma.returnRequest.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'ret-1', salesChannelId: 'channel-1' },
        }),
      );
    });

    it('should not filter by salesChannelId when channelId not provided in findById', async () => {
      (prisma.returnRequest.findFirst as jest.Mock).mockResolvedValue(mockReturnRequest);

      await service.findById('ret-1');

      expect(prisma.returnRequest.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'ret-1' },
        }),
      );
      const callArg = (prisma.returnRequest.findFirst as jest.Mock).mock.calls[0][0];
      expect(callArg.where).not.toHaveProperty('salesChannelId');
    });
  });

  // ── findByCustomer ───────────────────────────────────────────

  describe('findByCustomer', () => {
    it('should return paginated results for a customer', async () => {
      const returns = [
        { ...mockReturnRequest, id: 'ret-1' },
        { ...mockReturnRequest, id: 'ret-2' },
      ];
      (prisma.returnRequest.count as jest.Mock).mockResolvedValue(2);
      (prisma.returnRequest.findMany as jest.Mock).mockResolvedValue(returns);

      const result = await service.findByCustomer('cust-1');

      expect(prisma.returnRequest.count).toHaveBeenCalledWith({
        where: { customerId: 'cust-1' },
      });
      expect(prisma.returnRequest.findMany).toHaveBeenCalledWith({
        where: { customerId: 'cust-1' },
        include: { items: true, shipment: true },
        orderBy: { createdAt: 'desc' },
        take: 21,
      });
      expect(result.returns).toEqual(returns);
      expect(result.totalCount).toBe(2);
      expect(result.hasNextPage).toBe(false);
      expect(result.hasPreviousPage).toBe(false);
      expect(result.startCursor).toBe(encodeCursor('ret-1'));
      expect(result.endCursor).toBe(encodeCursor('ret-2'));
    });

    it('should handle cursor pagination', async () => {
      const cursor = encodeCursor('ret-1');
      const returns = [{ ...mockReturnRequest, id: 'ret-2' }];
      (prisma.returnRequest.count as jest.Mock).mockResolvedValue(5);
      (prisma.returnRequest.findMany as jest.Mock).mockResolvedValue(returns);

      const result = await service.findByCustomer('cust-1', 20, cursor);

      expect(prisma.returnRequest.findMany).toHaveBeenCalledWith({
        where: { customerId: 'cust-1' },
        include: { items: true, shipment: true },
        orderBy: { createdAt: 'desc' },
        take: 21,
        cursor: { id: decodeCursor(cursor) },
        skip: 1,
      });
      expect(result.hasPreviousPage).toBe(true);
      expect(result.hasNextPage).toBe(false);
    });

    it('should detect hasNextPage when more results exist', async () => {
      const returns = Array.from({ length: 3 }, (_, i) => ({
        ...mockReturnRequest,
        id: `ret-${i + 1}`,
      }));
      (prisma.returnRequest.count as jest.Mock).mockResolvedValue(5);
      (prisma.returnRequest.findMany as jest.Mock).mockResolvedValue(returns);

      const result = await service.findByCustomer('cust-1', 2);

      expect(result.hasNextPage).toBe(true);
      expect(result.returns).toHaveLength(2);
      expect(result.endCursor).toBe(encodeCursor('ret-2'));
    });

    it('should filter by status when provided', async () => {
      (prisma.returnRequest.count as jest.Mock).mockResolvedValue(0);
      (prisma.returnRequest.findMany as jest.Mock).mockResolvedValue([]);

      const result = await service.findByCustomer('cust-1', 20, undefined, 'REQUESTED' as never);

      expect(prisma.returnRequest.count).toHaveBeenCalledWith({
        where: { customerId: 'cust-1', status: 'REQUESTED' },
      });
      expect(prisma.returnRequest.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { customerId: 'cust-1', status: 'REQUESTED' },
        }),
      );
      expect(result.startCursor).toBeNull();
      expect(result.endCursor).toBeNull();
    });

    it('should filter by channelId in findByCustomer when provided', async () => {
      (prisma.returnRequest.count as jest.Mock).mockResolvedValue(0);
      (prisma.returnRequest.findMany as jest.Mock).mockResolvedValue([]);

      await service.findByCustomer('cust-1', 20, undefined, undefined, 'channel-1');

      expect(prisma.returnRequest.count).toHaveBeenCalledWith({
        where: { customerId: 'cust-1', salesChannelId: 'channel-1' },
      });
      expect(prisma.returnRequest.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { customerId: 'cust-1', salesChannelId: 'channel-1' },
        }),
      );
    });

    it('should not filter by salesChannelId when channelId is omitted', async () => {
      (prisma.returnRequest.count as jest.Mock).mockResolvedValue(0);
      (prisma.returnRequest.findMany as jest.Mock).mockResolvedValue([]);

      await service.findByCustomer('cust-1');

      expect(prisma.returnRequest.count).toHaveBeenCalledWith({
        where: { customerId: 'cust-1' },
      });
    });
  });

  // ── adminList ────────────────────────────────────────────────

  describe('adminList', () => {
    it('should return paginated results without filters', async () => {
      const returns = [
        { ...mockReturnRequest, id: 'ret-1' },
        { ...mockReturnRequest, id: 'ret-2' },
      ];
      (prisma.returnRequest.count as jest.Mock).mockResolvedValue(2);
      (prisma.returnRequest.findMany as jest.Mock).mockResolvedValue(returns);

      const result = await service.adminList();

      expect(prisma.returnRequest.count).toHaveBeenCalledWith({ where: {} });
      expect(prisma.returnRequest.findMany).toHaveBeenCalledWith({
        where: {},
        include: { items: true, shipment: true },
        orderBy: { createdAt: 'desc' },
        take: 21,
      });
      expect(result.returns).toEqual(returns);
      expect(result.totalCount).toBe(2);
    });

    it('should filter by status', async () => {
      (prisma.returnRequest.count as jest.Mock).mockResolvedValue(0);
      (prisma.returnRequest.findMany as jest.Mock).mockResolvedValue([]);

      await service.adminList(20, undefined, 'REQUESTED' as never);

      expect(prisma.returnRequest.count).toHaveBeenCalledWith({
        where: { status: 'REQUESTED' },
      });
    });

    it('should filter by orderId', async () => {
      (prisma.returnRequest.count as jest.Mock).mockResolvedValue(0);
      (prisma.returnRequest.findMany as jest.Mock).mockResolvedValue([]);

      await service.adminList(20, undefined, undefined, 'order-1');

      expect(prisma.returnRequest.count).toHaveBeenCalledWith({
        where: { orderId: 'order-1' },
      });
    });

    it('should filter by date range', async () => {
      const dateFrom = new Date('2026-01-01T00:00:00Z');
      const dateTo = new Date('2026-02-28T23:59:59Z');
      (prisma.returnRequest.count as jest.Mock).mockResolvedValue(0);
      (prisma.returnRequest.findMany as jest.Mock).mockResolvedValue([]);

      await service.adminList(20, undefined, undefined, undefined, dateFrom, dateTo);

      expect(prisma.returnRequest.count).toHaveBeenCalledWith({
        where: { createdAt: { gte: dateFrom, lte: dateTo } },
      });
    });

    it('should filter by dateFrom only', async () => {
      const dateFrom = new Date('2026-01-01T00:00:00Z');
      (prisma.returnRequest.count as jest.Mock).mockResolvedValue(0);
      (prisma.returnRequest.findMany as jest.Mock).mockResolvedValue([]);

      await service.adminList(20, undefined, undefined, undefined, dateFrom);

      expect(prisma.returnRequest.count).toHaveBeenCalledWith({
        where: { createdAt: { gte: dateFrom } },
      });
    });

    it('should filter by dateTo only', async () => {
      const dateTo = new Date('2026-02-28T23:59:59Z');
      (prisma.returnRequest.count as jest.Mock).mockResolvedValue(0);
      (prisma.returnRequest.findMany as jest.Mock).mockResolvedValue([]);

      await service.adminList(20, undefined, undefined, undefined, undefined, dateTo);

      expect(prisma.returnRequest.count).toHaveBeenCalledWith({
        where: { createdAt: { lte: dateTo } },
      });
    });

    it('should combine all filters', async () => {
      const dateFrom = new Date('2026-01-01T00:00:00Z');
      (prisma.returnRequest.count as jest.Mock).mockResolvedValue(0);
      (prisma.returnRequest.findMany as jest.Mock).mockResolvedValue([]);

      await service.adminList(20, undefined, 'REQUESTED' as never, 'order-1', dateFrom);

      expect(prisma.returnRequest.count).toHaveBeenCalledWith({
        where: {
          status: 'REQUESTED',
          orderId: 'order-1',
          createdAt: { gte: dateFrom },
        },
      });
    });

    it('should handle cursor pagination', async () => {
      const cursor = encodeCursor('ret-5');
      const returns = [{ ...mockReturnRequest, id: 'ret-6' }];
      (prisma.returnRequest.count as jest.Mock).mockResolvedValue(10);
      (prisma.returnRequest.findMany as jest.Mock).mockResolvedValue(returns);

      const result = await service.adminList(20, cursor);

      expect(prisma.returnRequest.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          cursor: { id: decodeCursor(cursor) },
          skip: 1,
        }),
      );
      expect(result.hasPreviousPage).toBe(true);
    });

    it('should detect hasNextPage when more results exist', async () => {
      const returns = Array.from({ length: 6 }, (_, i) => ({
        ...mockReturnRequest,
        id: `ret-${i + 1}`,
      }));
      (prisma.returnRequest.count as jest.Mock).mockResolvedValue(10);
      (prisma.returnRequest.findMany as jest.Mock).mockResolvedValue(returns);

      const result = await service.adminList(5);

      expect(result.hasNextPage).toBe(true);
      expect(result.returns).toHaveLength(5);
    });
  });
});
