import { ReturnInspectionService } from './return-inspection.service';
import { PrismaService } from '../../../common/database/prisma.service';
import { ReturnsService } from './returns.service';
import { PaymentsService } from '../../payments/services/payments.service';
import { InventoryService } from '../../inventory/services/inventory.service';
import { EventOutboxService } from '../../events/services/event-outbox.service';
import { ReturnStateError } from '../../../common/errors/return-state.error';
import { NotFoundError } from '../../../common/errors/not-found.error';
import { PaymentError } from '../../../common/errors/payment.error';

describe('ReturnInspectionService', () => {
  let service: ReturnInspectionService;
  let prisma: jest.Mocked<PrismaService>;
  let returnsService: jest.Mocked<ReturnsService>;
  let paymentsService: jest.Mocked<PaymentsService>;
  let inventoryService: jest.Mocked<InventoryService>;
  let outboxService: jest.Mocked<EventOutboxService>;
  let mockTx: Record<string, Record<string, jest.Mock>>;

  const mockReturnRequest = {
    id: 'ret-1',
    orderId: 'order-1',
    customerId: 'cust-1',
    status: 'INSPECTING',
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
        condition: null,
      },
      {
        id: 'ri-2',
        returnRequestId: 'ret-1',
        orderItemId: 'oi-2',
        quantity: 1,
        reason: 'WRONG_ITEM',
        condition: null,
      },
    ],
    shipment: {
      id: 'ship-1',
      returnRequestId: 'ret-1',
      carrier: 'FedEx',
      trackingNumber: 'TRACK123',
      shippedAt: new Date('2026-02-28T12:00:00Z'),
      receivedAt: new Date('2026-02-28T14:00:00Z'),
    },
    createdAt: new Date('2026-02-28T10:00:00Z'),
    updatedAt: new Date('2026-02-28T10:00:00Z'),
  };

  const mockRefund = {
    id: 'refund-1',
    orderId: 'order-1',
    amount: 5000,
    currencyCode: 'USD',
    status: 'PROCESSED',
  };

  const mockOrderItem1 = {
    id: 'oi-1',
    orderId: 'order-1',
    variantId: 'var-1',
    quantity: 5,
  };

  const mockOrderItem2 = {
    id: 'oi-2',
    orderId: 'order-1',
    variantId: 'var-2',
    quantity: 3,
  };

  const inspectionData = {
    returnRequestId: 'ret-1',
    itemConditions: [
      { returnItemId: 'ri-1', condition: 'DAMAGED' },
      { returnItemId: 'ri-2', condition: 'LIKE_NEW' },
    ],
    refundAmount: 5000,
    adminNotes: 'Inspection complete',
    restockItems: [{ returnItemId: 'ri-2', warehouseId: 'wh-1' }],
  };

  beforeEach(() => {
    mockTx = {
      returnItem: { update: jest.fn() },
      orderItem: { findUnique: jest.fn() },
      restock: { create: jest.fn() },
      returnRequest: {
        update: jest.fn(),
        findUniqueOrThrow: jest.fn(),
      },
    };

    prisma = {
      $transaction: jest.fn((cb: (tx: typeof mockTx) => Promise<unknown>) => cb(mockTx)),
      returnRequest: {
        findUnique: jest.fn(),
        updateMany: jest.fn(),
      },
      orderItem: {
        findUnique: jest.fn(),
      },
    } as unknown as jest.Mocked<PrismaService>;

    returnsService = {
      transitionStatus: jest.fn(),
    } as unknown as jest.Mocked<ReturnsService>;

    paymentsService = {
      processRefund: jest.fn(),
    } as unknown as jest.Mocked<PaymentsService>;

    inventoryService = {
      adjustStock: jest.fn(),
    } as unknown as jest.Mocked<InventoryService>;

    outboxService = {
      create: jest.fn().mockResolvedValue({ id: 'outbox-1' }),
    } as unknown as jest.Mocked<EventOutboxService>;

    service = new ReturnInspectionService(
      prisma,
      returnsService,
      paymentsService,
      inventoryService,
      outboxService,
    );
  });

  // ── startInspection ──────────────────────────────────────────

  describe('startInspection', () => {
    it('should delegate to returnsService.transitionStatus with INSPECTING', async () => {
      const inspecting = { ...mockReturnRequest, status: 'INSPECTING' };
      returnsService.transitionStatus.mockResolvedValue(inspecting as never);

      const result = await service.startInspection('ret-1');

      expect(returnsService.transitionStatus).toHaveBeenCalledWith('ret-1', 'INSPECTING');
      expect(result).toEqual(inspecting);
    });

    it('should propagate ReturnStateError from transitionStatus', async () => {
      returnsService.transitionStatus.mockRejectedValue(
        new ReturnStateError('Cannot transition return from REQUESTED to INSPECTING', 'REQUESTED', [
          'APPROVED',
          'REJECTED',
          'CANCELLED',
        ]),
      );

      await expect(service.startInspection('ret-1')).rejects.toThrow(ReturnStateError);
    });
  });

  // ── completeInspection ───────────────────────────────────────

  describe('completeInspection', () => {
    it('should process refund, restock, update conditions, and transition to REFUND_ISSUED', async () => {
      (prisma.returnRequest.findUnique as jest.Mock).mockResolvedValue(mockReturnRequest);
      (prisma.returnRequest.updateMany as jest.Mock).mockResolvedValue({ count: 1 });
      paymentsService.processRefund.mockResolvedValue(mockRefund as never);
      (prisma.orderItem.findUnique as jest.Mock).mockResolvedValue(mockOrderItem2);
      inventoryService.adjustStock.mockResolvedValue({} as never);
      mockTx.returnItem.update.mockResolvedValue({});
      mockTx.orderItem.findUnique.mockResolvedValue(mockOrderItem2);
      mockTx.restock.create.mockResolvedValue({});
      mockTx.returnRequest.update.mockResolvedValue({});
      mockTx.returnRequest.findUniqueOrThrow.mockResolvedValue({
        ...mockReturnRequest,
        status: 'REFUND_ISSUED',
        refundAmount: 5000,
      });

      const result = await service.completeInspection(inspectionData);

      // Verify optimistic lock acquired before refund
      expect(prisma.returnRequest.updateMany).toHaveBeenCalledWith({
        where: { id: 'ret-1', status: 'INSPECTING' },
        data: expect.objectContaining({
          status: 'REFUND_ISSUED',
          refundAmount: 5000,
          adminNotes: 'Inspection complete',
        }),
      });

      // Verify refund was processed
      expect(paymentsService.processRefund).toHaveBeenCalledWith('order-1', 5000, 'Return refund');

      // Verify inventory adjustment for restock items
      expect(inventoryService.adjustStock).toHaveBeenCalledWith({
        variantId: 'var-2',
        warehouseId: 'wh-1',
        quantity: 1,
        type: 'RETURN',
        referenceType: 'return_item',
        referenceId: 'ri-2',
        note: 'Restocked from return ret-1',
      });

      // Verify item conditions updated
      expect(mockTx.returnItem.update).toHaveBeenCalledWith({
        where: { id: 'ri-1' },
        data: { condition: 'DAMAGED' },
      });
      expect(mockTx.returnItem.update).toHaveBeenCalledWith({
        where: { id: 'ri-2' },
        data: { condition: 'LIKE_NEW' },
      });

      // Verify restock record created in transaction
      expect(mockTx.restock.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          returnItemId: 'ri-2',
          variantId: 'var-2',
          warehouseId: 'wh-1',
          quantity: 1,
        }),
      });

      // Verify currencyCode updated in final transaction
      expect(mockTx.returnRequest.update).toHaveBeenCalledWith({
        where: { id: 'ret-1' },
        data: { currencyCode: 'USD' },
      });

      expect(result.status).toBe('REFUND_ISSUED');
    });

    it('should emit return.closed event', async () => {
      (prisma.returnRequest.findUnique as jest.Mock).mockResolvedValue(mockReturnRequest);
      (prisma.returnRequest.updateMany as jest.Mock).mockResolvedValue({ count: 1 });
      paymentsService.processRefund.mockResolvedValue(mockRefund as never);
      mockTx.returnItem.update.mockResolvedValue({});
      mockTx.returnRequest.update.mockResolvedValue({});
      mockTx.returnRequest.findUniqueOrThrow.mockResolvedValue({
        ...mockReturnRequest,
        status: 'REFUND_ISSUED',
      });

      await service.completeInspection({
        ...inspectionData,
        restockItems: [],
      });

      expect(outboxService.create).toHaveBeenCalledWith(mockTx, {
        eventType: 'return.closed',
        aggregateType: 'return',
        aggregateId: 'ret-1',
        payload: expect.objectContaining({
          returnRequestId: 'ret-1',
          orderId: 'order-1',
          outcome: 'refunded',
          refundAmount: 5000,
          refundId: 'refund-1',
        }),
      });
    });

    it('should throw NotFoundError when return request does not exist', async () => {
      (prisma.returnRequest.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(service.completeInspection(inspectionData)).rejects.toThrow(NotFoundError);
      await expect(service.completeInspection(inspectionData)).rejects.toThrow(
        'ReturnRequest with id ret-1 not found',
      );

      expect(paymentsService.processRefund).not.toHaveBeenCalled();
    });

    it('should throw ReturnStateError when return is not in INSPECTING status', async () => {
      const approved = { ...mockReturnRequest, status: 'APPROVED' };
      (prisma.returnRequest.findUnique as jest.Mock).mockResolvedValue(approved);

      try {
        await service.completeInspection(inspectionData);
        fail('Expected ReturnStateError to be thrown');
      } catch (error) {
        expect(error).toBeInstanceOf(ReturnStateError);
        const stateError = error as ReturnStateError;
        expect(stateError.currentStatus).toBe('APPROVED');
        expect(stateError.message).toContain('Cannot complete inspection');
      }

      expect(paymentsService.processRefund).not.toHaveBeenCalled();
    });

    it('should propagate PaymentError from processRefund', async () => {
      (prisma.returnRequest.findUnique as jest.Mock).mockResolvedValue(mockReturnRequest);
      (prisma.returnRequest.updateMany as jest.Mock).mockResolvedValue({ count: 1 });
      paymentsService.processRefund.mockRejectedValue(
        new PaymentError('No successful payment found for this order'),
      );

      await expect(service.completeInspection(inspectionData)).rejects.toThrow(PaymentError);
      await expect(service.completeInspection(inspectionData)).rejects.toThrow(
        'No successful payment found for this order',
      );
    });

    it('should continue when one adjustStock fails (partial restock failure)', async () => {
      const dataWithTwoRestockItems = {
        ...inspectionData,
        restockItems: [
          { returnItemId: 'ri-1', warehouseId: 'wh-1' },
          { returnItemId: 'ri-2', warehouseId: 'wh-2' },
        ],
      };

      (prisma.returnRequest.findUnique as jest.Mock).mockResolvedValue(mockReturnRequest);
      (prisma.returnRequest.updateMany as jest.Mock).mockResolvedValue({ count: 1 });
      paymentsService.processRefund.mockResolvedValue(mockRefund as never);

      // First item's orderItem lookup for inventory adjustment
      (prisma.orderItem.findUnique as jest.Mock)
        .mockResolvedValueOnce(mockOrderItem1)
        .mockResolvedValueOnce(mockOrderItem2);

      // First adjustStock fails, second succeeds
      inventoryService.adjustStock
        .mockRejectedValueOnce(new Error('Warehouse unavailable'))
        .mockResolvedValueOnce({} as never);

      mockTx.returnItem.update.mockResolvedValue({});
      mockTx.orderItem.findUnique
        .mockResolvedValueOnce(mockOrderItem1)
        .mockResolvedValueOnce(mockOrderItem2);
      mockTx.restock.create.mockResolvedValue({});
      mockTx.returnRequest.update.mockResolvedValue({});
      mockTx.returnRequest.findUniqueOrThrow.mockResolvedValue({
        ...mockReturnRequest,
        status: 'REFUND_ISSUED',
      });

      const result = await service.completeInspection(dataWithTwoRestockItems);

      // Should still complete despite partial failure
      expect(result.status).toBe('REFUND_ISSUED');
      expect(prisma.returnRequest.updateMany).toHaveBeenCalled();
    });

    it('should handle inspection without restock items', async () => {
      const dataNoRestock = {
        ...inspectionData,
        restockItems: undefined,
      };

      (prisma.returnRequest.findUnique as jest.Mock).mockResolvedValue(mockReturnRequest);
      (prisma.returnRequest.updateMany as jest.Mock).mockResolvedValue({ count: 1 });
      paymentsService.processRefund.mockResolvedValue(mockRefund as never);
      mockTx.returnItem.update.mockResolvedValue({});
      mockTx.returnRequest.update.mockResolvedValue({});
      mockTx.returnRequest.findUniqueOrThrow.mockResolvedValue({
        ...mockReturnRequest,
        status: 'REFUND_ISSUED',
      });

      const result = await service.completeInspection(dataNoRestock);

      expect(inventoryService.adjustStock).not.toHaveBeenCalled();
      expect(mockTx.restock.create).not.toHaveBeenCalled();
      expect(result.status).toBe('REFUND_ISSUED');
    });

    it('should not include adminNotes when undefined', async () => {
      const dataNoNotes = {
        ...inspectionData,
        adminNotes: undefined,
        restockItems: [],
      };

      (prisma.returnRequest.findUnique as jest.Mock).mockResolvedValue(mockReturnRequest);
      (prisma.returnRequest.updateMany as jest.Mock).mockResolvedValue({ count: 1 });
      paymentsService.processRefund.mockResolvedValue(mockRefund as never);
      mockTx.returnItem.update.mockResolvedValue({});
      mockTx.returnRequest.update.mockResolvedValue({});
      mockTx.returnRequest.findUniqueOrThrow.mockResolvedValue({
        ...mockReturnRequest,
        status: 'REFUND_ISSUED',
      });

      await service.completeInspection(dataNoNotes);

      expect(prisma.returnRequest.updateMany).toHaveBeenCalledWith({
        where: { id: 'ret-1', status: 'INSPECTING' },
        data: {
          status: 'REFUND_ISSUED',
          refundAmount: 5000,
        },
      });
    });

    it('should throw ReturnStateError on concurrent modification', async () => {
      (prisma.returnRequest.findUnique as jest.Mock).mockResolvedValue(mockReturnRequest);
      (prisma.returnRequest.updateMany as jest.Mock).mockResolvedValue({ count: 0 });

      await expect(
        service.completeInspection({
          ...inspectionData,
          restockItems: [],
        }),
      ).rejects.toThrow(ReturnStateError);
      await expect(
        service.completeInspection({
          ...inspectionData,
          restockItems: [],
        }),
      ).rejects.toThrow('Return request status changed concurrently');

      expect(paymentsService.processRefund).not.toHaveBeenCalled();
    });

    it('should return fully loaded return after completion', async () => {
      (prisma.returnRequest.findUnique as jest.Mock).mockResolvedValue(mockReturnRequest);
      (prisma.returnRequest.updateMany as jest.Mock).mockResolvedValue({ count: 1 });
      paymentsService.processRefund.mockResolvedValue(mockRefund as never);
      mockTx.returnItem.update.mockResolvedValue({});
      mockTx.returnRequest.update.mockResolvedValue({});
      mockTx.returnRequest.findUniqueOrThrow.mockResolvedValue({
        ...mockReturnRequest,
        status: 'REFUND_ISSUED',
      });

      await service.completeInspection({
        ...inspectionData,
        restockItems: [],
      });

      expect(mockTx.returnRequest.findUniqueOrThrow).toHaveBeenCalledWith({
        where: { id: 'ret-1' },
        include: { items: true, shipment: true },
      });
    });
  });
});
