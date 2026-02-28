import { FulfillmentsService, FulfillmentError } from './fulfillments.service';
import { PrismaService } from '../../../common/database/prisma.service';

describe('FulfillmentsService', () => {
  let service: FulfillmentsService;
  let prisma: jest.Mocked<PrismaService>;
  let mockTx: Record<string, Record<string, jest.Mock>>;

  const mockOrder = {
    id: 'order-1',
    items: [
      { id: 'item-1', orderId: 'order-1', variantId: 'var-1', quantity: 2 },
      { id: 'item-2', orderId: 'order-1', variantId: 'var-2', quantity: 1 },
    ],
  };

  const mockFulfillment = {
    id: 'fulfillment-1',
    orderId: 'order-1',
    status: 'PENDING',
    warehouseId: null as string | null,
    shippingMethodId: null as string | null,
    trackingNumber: null as string | null,
    trackingUrl: null as string | null,
    shippedAt: null as Date | null,
    deliveredAt: null as Date | null,
    createdAt: new Date(),
    updatedAt: new Date(),
    items: [],
  };

  const mockFulfillmentWithItems = {
    ...mockFulfillment,
    items: [
      {
        id: 'fi-1',
        fulfillmentId: 'fulfillment-1',
        orderItemId: 'item-1',
        quantity: 2,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ],
  };

  beforeEach(() => {
    mockTx = {
      order: {
        findUnique: jest.fn(),
      },
      fulfillment: {
        create: jest.fn(),
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn(),
        update: jest.fn(),
      },
      fulfillmentItem: {
        createMany: jest.fn(),
      },
    };

    prisma = {
      fulfillment: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
      },
      $transaction: jest.fn((fn: (tx: unknown) => Promise<unknown>) => fn(mockTx)),
    } as unknown as jest.Mocked<PrismaService>;

    service = new FulfillmentsService(prisma);
  });

  describe('create', () => {
    it('should create fulfillment and its items successfully', async () => {
      mockTx.order.findUnique.mockResolvedValue(mockOrder);
      mockTx.fulfillment.create.mockResolvedValue(mockFulfillment);
      mockTx.fulfillmentItem.createMany.mockResolvedValue({ count: 1 });
      mockTx.fulfillment.findUniqueOrThrow.mockResolvedValue(mockFulfillmentWithItems);

      const result = await service.create({
        orderId: 'order-1',
        items: [{ orderItemId: 'item-1', quantity: 2 }],
      });

      expect(result).toEqual(mockFulfillmentWithItems);
      expect(mockTx.order.findUnique).toHaveBeenCalledWith({
        where: { id: 'order-1' },
        include: { items: true },
      });
      expect(mockTx.fulfillment.create).toHaveBeenCalledWith({
        data: {
          orderId: 'order-1',
          status: 'PENDING',
          warehouseId: undefined,
          shippingMethodId: undefined,
          trackingNumber: undefined,
          trackingUrl: undefined,
        },
      });
      expect(mockTx.fulfillmentItem.createMany).toHaveBeenCalledWith({
        data: [
          {
            fulfillmentId: 'fulfillment-1',
            orderItemId: 'item-1',
            quantity: 2,
          },
        ],
      });
      expect(mockTx.fulfillment.findUniqueOrThrow).toHaveBeenCalledWith({
        where: { id: 'fulfillment-1' },
        include: { items: true },
      });
    });

    it('should create a fulfillment item for each item in the input', async () => {
      mockTx.order.findUnique.mockResolvedValue(mockOrder);
      mockTx.fulfillment.create.mockResolvedValue(mockFulfillment);
      mockTx.fulfillmentItem.createMany.mockResolvedValue({ count: 2 });
      mockTx.fulfillment.findUniqueOrThrow.mockResolvedValue(mockFulfillmentWithItems);

      await service.create({
        orderId: 'order-1',
        items: [
          { orderItemId: 'item-1', quantity: 2 },
          { orderItemId: 'item-2', quantity: 1 },
        ],
      });

      expect(mockTx.fulfillmentItem.createMany).toHaveBeenCalledTimes(1);
      expect(mockTx.fulfillmentItem.createMany).toHaveBeenCalledWith({
        data: [
          { fulfillmentId: 'fulfillment-1', orderItemId: 'item-1', quantity: 2 },
          { fulfillmentId: 'fulfillment-1', orderItemId: 'item-2', quantity: 1 },
        ],
      });
    });

    it('should create fulfillment with optional fields when provided', async () => {
      mockTx.order.findUnique.mockResolvedValue(mockOrder);
      mockTx.fulfillment.create.mockResolvedValue({
        ...mockFulfillment,
        warehouseId: 'wh-1',
        shippingMethodId: 'method-1',
        trackingNumber: 'TRACK123',
        trackingUrl: 'https://track.example.com/TRACK123',
      });
      mockTx.fulfillmentItem.createMany.mockResolvedValue({ count: 1 });
      mockTx.fulfillment.findUniqueOrThrow.mockResolvedValue(mockFulfillmentWithItems);

      await service.create({
        orderId: 'order-1',
        items: [{ orderItemId: 'item-1', quantity: 2 }],
        warehouseId: 'wh-1',
        shippingMethodId: 'method-1',
        trackingNumber: 'TRACK123',
        trackingUrl: 'https://track.example.com/TRACK123',
      });

      expect(mockTx.fulfillment.create).toHaveBeenCalledWith({
        data: {
          orderId: 'order-1',
          status: 'PENDING',
          warehouseId: 'wh-1',
          shippingMethodId: 'method-1',
          trackingNumber: 'TRACK123',
          trackingUrl: 'https://track.example.com/TRACK123',
        },
      });
    });

    it('should throw FulfillmentError when order does not exist', async () => {
      mockTx.order.findUnique.mockResolvedValue(null);

      await expect(
        service.create({
          orderId: 'missing-order',
          items: [{ orderItemId: 'item-1', quantity: 1 }],
        }),
      ).rejects.toThrow(FulfillmentError);

      await expect(
        service.create({
          orderId: 'missing-order',
          items: [{ orderItemId: 'item-1', quantity: 1 }],
        }),
      ).rejects.toThrow('Order missing-order not found');
    });

    it('should throw FulfillmentError when orderItemId does not belong to the order', async () => {
      mockTx.order.findUnique.mockResolvedValue(mockOrder);

      await expect(
        service.create({
          orderId: 'order-1',
          items: [{ orderItemId: 'non-existent-item', quantity: 1 }],
        }),
      ).rejects.toThrow(FulfillmentError);

      await expect(
        service.create({
          orderId: 'order-1',
          items: [{ orderItemId: 'non-existent-item', quantity: 1 }],
        }),
      ).rejects.toThrow('Order item non-existent-item does not belong to order order-1');
    });

    it('should run the operation inside a transaction', async () => {
      mockTx.order.findUnique.mockResolvedValue(mockOrder);
      mockTx.fulfillment.create.mockResolvedValue(mockFulfillment);
      mockTx.fulfillmentItem.createMany.mockResolvedValue({ count: 1 });
      mockTx.fulfillment.findUniqueOrThrow.mockResolvedValue(mockFulfillmentWithItems);

      await service.create({
        orderId: 'order-1',
        items: [{ orderItemId: 'item-1', quantity: 2 }],
      });

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    });
  });

  describe('updateStatus', () => {
    it('should update status on a valid PENDING -> PROCESSING transition', async () => {
      const processingFulfillment = {
        ...mockFulfillmentWithItems,
        status: 'PROCESSING',
      };
      mockTx.fulfillment.findUnique.mockResolvedValue(mockFulfillment);
      mockTx.fulfillment.update.mockResolvedValue(processingFulfillment);

      const result = await service.updateStatus('fulfillment-1', 'PROCESSING');

      expect(result).toEqual(processingFulfillment);
      expect(mockTx.fulfillment.update).toHaveBeenCalledWith({
        where: { id: 'fulfillment-1' },
        data: { status: 'PROCESSING' },
        include: { items: true },
      });
    });

    it('should update status on a valid PENDING -> SHIPPED transition and set shippedAt', async () => {
      const shippedFulfillment = {
        ...mockFulfillmentWithItems,
        status: 'SHIPPED',
        shippedAt: expect.any(Date),
      };
      mockTx.fulfillment.findUnique.mockResolvedValue(mockFulfillment);
      mockTx.fulfillment.update.mockResolvedValue(shippedFulfillment);

      const result = await service.updateStatus('fulfillment-1', 'SHIPPED');

      expect(result?.status).toBe('SHIPPED');
      expect(mockTx.fulfillment.update).toHaveBeenCalledWith({
        where: { id: 'fulfillment-1' },
        data: expect.objectContaining({ status: 'SHIPPED', shippedAt: expect.any(Date) }),
        include: { items: true },
      });
    });

    it('should update status on a valid SHIPPED -> DELIVERED transition and set deliveredAt', async () => {
      const shippedFulfillment = { ...mockFulfillment, status: 'SHIPPED' };
      const deliveredFulfillment = {
        ...mockFulfillmentWithItems,
        status: 'DELIVERED',
        deliveredAt: expect.any(Date),
      };
      mockTx.fulfillment.findUnique.mockResolvedValue(shippedFulfillment);
      mockTx.fulfillment.update.mockResolvedValue(deliveredFulfillment);

      const result = await service.updateStatus('fulfillment-1', 'DELIVERED');

      expect(result?.status).toBe('DELIVERED');
      expect(mockTx.fulfillment.update).toHaveBeenCalledWith({
        where: { id: 'fulfillment-1' },
        data: expect.objectContaining({ status: 'DELIVERED', deliveredAt: expect.any(Date) }),
        include: { items: true },
      });
    });

    it('should update status on a valid PROCESSING -> CANCELLED transition', async () => {
      const processingFulfillment = { ...mockFulfillment, status: 'PROCESSING' };
      const cancelledFulfillment = { ...mockFulfillmentWithItems, status: 'CANCELLED' };
      mockTx.fulfillment.findUnique.mockResolvedValue(processingFulfillment);
      mockTx.fulfillment.update.mockResolvedValue(cancelledFulfillment);

      const result = await service.updateStatus('fulfillment-1', 'CANCELLED');

      expect(result?.status).toBe('CANCELLED');
    });

    it('should throw FulfillmentError on invalid PENDING -> DELIVERED transition', async () => {
      mockTx.fulfillment.findUnique.mockResolvedValue(mockFulfillment);

      await expect(service.updateStatus('fulfillment-1', 'DELIVERED')).rejects.toThrow(
        FulfillmentError,
      );
      await expect(service.updateStatus('fulfillment-1', 'DELIVERED')).rejects.toThrow(
        'Cannot transition fulfillment from PENDING to DELIVERED',
      );
    });

    it('should throw FulfillmentError on invalid DELIVERED -> CANCELLED transition', async () => {
      const deliveredFulfillment = { ...mockFulfillment, status: 'DELIVERED' };
      mockTx.fulfillment.findUnique.mockResolvedValue(deliveredFulfillment);

      await expect(service.updateStatus('fulfillment-1', 'CANCELLED')).rejects.toThrow(
        FulfillmentError,
      );
      await expect(service.updateStatus('fulfillment-1', 'CANCELLED')).rejects.toThrow(
        'Cannot transition fulfillment from DELIVERED to CANCELLED',
      );
    });

    it('should throw FulfillmentError on invalid CANCELLED -> PENDING transition', async () => {
      const cancelledFulfillment = { ...mockFulfillment, status: 'CANCELLED' };
      mockTx.fulfillment.findUnique.mockResolvedValue(cancelledFulfillment);

      await expect(service.updateStatus('fulfillment-1', 'PENDING')).rejects.toThrow(
        FulfillmentError,
      );
    });

    it('should throw FulfillmentError on invalid SHIPPED -> PROCESSING transition', async () => {
      const shippedFulfillment = { ...mockFulfillment, status: 'SHIPPED' };
      mockTx.fulfillment.findUnique.mockResolvedValue(shippedFulfillment);

      await expect(service.updateStatus('fulfillment-1', 'PROCESSING')).rejects.toThrow(
        FulfillmentError,
      );
      await expect(service.updateStatus('fulfillment-1', 'PROCESSING')).rejects.toThrow(
        'Cannot transition fulfillment from SHIPPED to PROCESSING',
      );
    });

    it('should return null when fulfillment does not exist', async () => {
      mockTx.fulfillment.findUnique.mockResolvedValue(null);

      const result = await service.updateStatus('non-existent', 'PROCESSING');

      expect(result).toBeNull();
      expect(mockTx.fulfillment.update).not.toHaveBeenCalled();
    });

    it('should not set shippedAt or deliveredAt for non-SHIPPED/DELIVERED transitions', async () => {
      const processingFulfillment = {
        ...mockFulfillmentWithItems,
        status: 'PROCESSING',
      };
      mockTx.fulfillment.findUnique.mockResolvedValue(mockFulfillment);
      mockTx.fulfillment.update.mockResolvedValue(processingFulfillment);

      await service.updateStatus('fulfillment-1', 'PROCESSING');

      const updateCall = mockTx.fulfillment.update.mock.calls[0][0];
      expect(updateCall.data).not.toHaveProperty('shippedAt');
      expect(updateCall.data).not.toHaveProperty('deliveredAt');
    });

    it('should run the operation inside a transaction', async () => {
      mockTx.fulfillment.findUnique.mockResolvedValue(mockFulfillment);
      mockTx.fulfillment.update.mockResolvedValue({
        ...mockFulfillmentWithItems,
        status: 'PROCESSING',
      });

      await service.updateStatus('fulfillment-1', 'PROCESSING');

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    });
  });

  describe('findByOrderId', () => {
    it('should return fulfillments for the given order ordered by createdAt desc', async () => {
      const fulfillments = [mockFulfillmentWithItems];
      (prisma.fulfillment.findMany as jest.Mock).mockResolvedValue(fulfillments);

      const result = await service.findByOrderId('order-1');

      expect(result).toEqual(fulfillments);
      expect(prisma.fulfillment.findMany).toHaveBeenCalledWith({
        where: { orderId: 'order-1' },
        include: { items: true },
        orderBy: { createdAt: 'desc' },
      });
    });

    it('should return empty array when order has no fulfillments', async () => {
      (prisma.fulfillment.findMany as jest.Mock).mockResolvedValue([]);

      const result = await service.findByOrderId('order-with-no-fulfillments');

      expect(result).toHaveLength(0);
    });

    it('should return all fulfillments when order has multiple', async () => {
      const secondFulfillment = {
        ...mockFulfillmentWithItems,
        id: 'fulfillment-2',
        status: 'SHIPPED',
      };
      (prisma.fulfillment.findMany as jest.Mock).mockResolvedValue([
        secondFulfillment,
        mockFulfillmentWithItems,
      ]);

      const result = await service.findByOrderId('order-1');

      expect(result).toHaveLength(2);
      expect(result[0].id).toBe('fulfillment-2');
    });
  });
});
