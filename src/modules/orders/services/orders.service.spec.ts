import { ForbiddenException } from '@nestjs/common';
import { OrdersService } from './orders.service';
import { PrismaService } from '../../../common/database/prisma.service';
import { OrderStateError } from '../../../common/errors/order-state.error';
import { encodeCursor, decodeCursor } from '../../../common/graphql/cursor-page-info.type';
import { OrderNumberService } from './order-number.service';
import { EventOutboxService } from '../../events/services/event-outbox.service';

describe('OrdersService', () => {
  let service: OrdersService;
  let prisma: jest.Mocked<PrismaService>;
  let orderNumberService: jest.Mocked<OrderNumberService>;
  let outboxService: jest.Mocked<EventOutboxService>;
  let mockTx: Record<string, Record<string, jest.Mock>>;

  const mockShippingAddress = {
    id: 'addr-ship-1',
    firstName: 'John',
    lastName: 'Doe',
    company: null,
    line1: '123 Main St',
    line2: null,
    city: 'Springfield',
    state: 'IL',
    postalCode: '62701',
    countryCode: 'US',
    phone: null,
  };

  const mockBillingAddress = {
    id: 'addr-bill-1',
    firstName: 'John',
    lastName: 'Doe',
    company: null,
    line1: '456 Oak Ave',
    line2: null,
    city: 'Springfield',
    state: 'IL',
    postalCode: '62701',
    countryCode: 'US',
    phone: null,
  };

  const mockOrder = {
    id: 'order-1',
    number: 'ORD-20260228-AB12',
    customerId: 'cust-1',
    email: 'john@example.com',
    status: 'PLACED',
    shippingAddressId: 'addr-ship-1',
    billingAddressId: 'addr-bill-1',
    shippingMethodName: 'Standard Shipping',
    subtotal: 10000,
    shippingTotal: 500,
    taxTotal: 800,
    discountTotal: 0,
    grandTotal: 11300,
    currencyCode: 'USD',
    placedAt: new Date('2026-02-28T10:00:00Z'),
    createdAt: new Date('2026-02-28T10:00:00Z'),
    updatedAt: new Date('2026-02-28T10:00:00Z'),
  };

  const mockOrderWithIncludes = {
    ...mockOrder,
    items: [
      {
        id: 'item-1',
        orderId: 'order-1',
        variantId: 'var-1',
        sku: 'SKU-001',
        productName: 'Widget',
        variantName: 'Blue / Large',
        quantity: 2,
        unitPrice: 5000,
        taxAmount: 400,
        discountAmount: 0,
        lineTotal: 10000,
      },
    ],
    shippingAddress: mockShippingAddress,
    billingAddress: mockBillingAddress,
    statusHistory: [
      {
        id: 'hist-1',
        orderId: 'order-1',
        fromStatus: null,
        toStatus: 'PLACED',
        note: 'Order placed from checkout',
        changedBy: null,
        createdAt: new Date('2026-02-28T10:00:00Z'),
      },
    ],
  };

  const checkoutData = {
    customerId: 'cust-1',
    salesChannelId: 'channel-1',
    email: 'john@example.com',
    shippingAddress: {
      firstName: 'John',
      lastName: 'Doe',
      line1: '123 Main St',
      city: 'Springfield',
      state: 'IL',
      postalCode: '62701',
      countryCode: 'US',
    },
    billingAddress: {
      firstName: 'John',
      lastName: 'Doe',
      line1: '456 Oak Ave',
      city: 'Springfield',
      state: 'IL',
      postalCode: '62701',
      countryCode: 'US',
    },
    shippingMethodName: 'Standard Shipping',
    items: [
      {
        variantId: 'var-1',
        sku: 'SKU-001',
        productName: 'Widget',
        variantName: 'Blue / Large',
        quantity: 2,
        unitPrice: 5000,
        taxAmount: 400,
        discountAmount: 0,
        lineTotal: 10000,
      },
    ],
    subtotal: 10000,
    shippingTotal: 500,
    taxTotal: 800,
    discountTotal: 0,
    grandTotal: 11300,
    currencyCode: 'USD',
  };

  beforeEach(() => {
    mockTx = {
      orderAddressSnapshot: {
        create: jest.fn(),
      },
      order: {
        create: jest.fn(),
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn(),
        updateMany: jest.fn(),
      },
      orderItem: {
        create: jest.fn(),
      },
      orderStatusHistory: {
        create: jest.fn(),
      },
    };

    prisma = {
      $transaction: jest.fn((fn: (tx: unknown) => Promise<unknown>) => fn(mockTx)),
      order: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
      },
    } as unknown as jest.Mocked<PrismaService>;

    orderNumberService = {
      generate: jest.fn(),
    } as unknown as jest.Mocked<OrderNumberService>;

    outboxService = {
      create: jest.fn().mockResolvedValue({ id: 'outbox-1' }),
    } as unknown as jest.Mocked<EventOutboxService>;

    service = new OrdersService(prisma, orderNumberService, outboxService);
  });

  describe('createFromCheckout', () => {
    it('should create order with snapshot addresses, items, and status history entry', async () => {
      (orderNumberService.generate as jest.Mock).mockResolvedValue('ORD-20260228-AB12');
      mockTx.orderAddressSnapshot.create
        .mockResolvedValueOnce(mockShippingAddress)
        .mockResolvedValueOnce(mockBillingAddress);
      mockTx.order.create.mockResolvedValue(mockOrder);
      mockTx.orderItem.create.mockResolvedValue({});
      mockTx.orderStatusHistory.create.mockResolvedValue({});
      mockTx.order.findUniqueOrThrow.mockResolvedValue(mockOrderWithIncludes);

      const result = await service.createFromCheckout(checkoutData);

      expect(orderNumberService.generate).toHaveBeenCalledTimes(1);

      expect(mockTx.orderAddressSnapshot.create).toHaveBeenCalledTimes(2);
      expect(mockTx.orderAddressSnapshot.create).toHaveBeenNthCalledWith(1, {
        data: checkoutData.shippingAddress,
      });
      expect(mockTx.orderAddressSnapshot.create).toHaveBeenNthCalledWith(2, {
        data: checkoutData.billingAddress,
      });

      expect(mockTx.order.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          number: 'ORD-20260228-AB12',
          customerId: 'cust-1',
          email: 'john@example.com',
          status: 'PLACED',
          shippingAddressId: 'addr-ship-1',
          billingAddressId: 'addr-bill-1',
          shippingMethodName: 'Standard Shipping',
          subtotal: 10000,
          shippingTotal: 500,
          taxTotal: 800,
          discountTotal: 0,
          grandTotal: 11300,
          currencyCode: 'USD',
        }),
      });

      expect(mockTx.orderItem.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          orderId: 'order-1',
          variantId: 'var-1',
          sku: 'SKU-001',
          productName: 'Widget',
          variantName: 'Blue / Large',
          quantity: 2,
          unitPrice: 5000,
          taxAmount: 400,
          discountAmount: 0,
          lineTotal: 10000,
        }),
      });

      expect(mockTx.orderStatusHistory.create).toHaveBeenCalledWith({
        data: {
          orderId: 'order-1',
          fromStatus: null,
          toStatus: 'PLACED',
          note: 'Order placed from checkout',
        },
      });

      expect(mockTx.order.findUniqueOrThrow).toHaveBeenCalledWith({
        where: { id: 'order-1' },
        include: {
          items: true,
          shippingAddress: true,
          billingAddress: true,
          statusHistory: { orderBy: { createdAt: 'desc' } },
        },
      });

      expect(result).toEqual(mockOrderWithIncludes);
    });

    it('should create items for each entry in the items array', async () => {
      const multiItemData = {
        ...checkoutData,
        items: [
          {
            variantId: 'var-1',
            sku: 'SKU-001',
            productName: 'Widget',
            variantName: 'Blue / Large',
            quantity: 2,
            unitPrice: 5000,
            taxAmount: 400,
            discountAmount: 0,
            lineTotal: 10000,
          },
          {
            variantId: 'var-2',
            sku: 'SKU-002',
            productName: 'Gadget',
            variantName: 'Red / Small',
            quantity: 1,
            unitPrice: 3000,
            taxAmount: 200,
            discountAmount: 0,
            lineTotal: 3000,
          },
        ],
      };

      (orderNumberService.generate as jest.Mock).mockResolvedValue('ORD-20260228-AB12');
      mockTx.orderAddressSnapshot.create
        .mockResolvedValueOnce(mockShippingAddress)
        .mockResolvedValueOnce(mockBillingAddress);
      mockTx.order.create.mockResolvedValue(mockOrder);
      mockTx.orderItem.create.mockResolvedValue({});
      mockTx.orderStatusHistory.create.mockResolvedValue({});
      mockTx.order.findUniqueOrThrow.mockResolvedValue(mockOrderWithIncludes);

      await service.createFromCheckout(multiItemData);

      expect(mockTx.orderItem.create).toHaveBeenCalledTimes(2);
    });

    it('should include salesChannelId in order creation', async () => {
      (orderNumberService.generate as jest.Mock).mockResolvedValue('ORD-20260228-AB12');
      mockTx.orderAddressSnapshot.create
        .mockResolvedValueOnce(mockShippingAddress)
        .mockResolvedValueOnce(mockBillingAddress);
      mockTx.order.create.mockResolvedValue(mockOrder);
      mockTx.orderItem.create.mockResolvedValue({});
      mockTx.orderStatusHistory.create.mockResolvedValue({});
      mockTx.order.findUniqueOrThrow.mockResolvedValue(mockOrderWithIncludes);

      await service.createFromCheckout(checkoutData);

      expect(mockTx.order.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          salesChannelId: 'channel-1',
        }),
      });
    });

    it('should include salesChannelId in event payload', async () => {
      (orderNumberService.generate as jest.Mock).mockResolvedValue('ORD-20260228-AB12');
      mockTx.orderAddressSnapshot.create
        .mockResolvedValueOnce(mockShippingAddress)
        .mockResolvedValueOnce(mockBillingAddress);
      mockTx.order.create.mockResolvedValue(mockOrder);
      mockTx.orderItem.create.mockResolvedValue({});
      mockTx.orderStatusHistory.create.mockResolvedValue({});
      mockTx.order.findUniqueOrThrow.mockResolvedValue(mockOrderWithIncludes);

      await service.createFromCheckout(checkoutData);

      expect(outboxService.create).toHaveBeenCalledWith(
        mockTx,
        expect.objectContaining({
          eventType: 'order.placed',
          payload: expect.objectContaining({
            salesChannelId: 'channel-1',
          }),
        }),
      );
    });

    it('should set salesChannelId to null in event payload when not provided', async () => {
      const dataWithoutChannel = { ...checkoutData, salesChannelId: undefined };
      (orderNumberService.generate as jest.Mock).mockResolvedValue('ORD-20260228-AB12');
      mockTx.orderAddressSnapshot.create
        .mockResolvedValueOnce(mockShippingAddress)
        .mockResolvedValueOnce(mockBillingAddress);
      mockTx.order.create.mockResolvedValue(mockOrder);
      mockTx.orderItem.create.mockResolvedValue({});
      mockTx.orderStatusHistory.create.mockResolvedValue({});
      mockTx.order.findUniqueOrThrow.mockResolvedValue(mockOrderWithIncludes);

      await service.createFromCheckout(dataWithoutChannel);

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
      (orderNumberService.generate as jest.Mock).mockResolvedValue('ORD-20260228-AB12');
      mockTx.orderAddressSnapshot.create
        .mockResolvedValueOnce(mockShippingAddress)
        .mockResolvedValueOnce(mockBillingAddress);
      mockTx.order.create.mockResolvedValue(mockOrder);
      mockTx.orderItem.create.mockResolvedValue({});
      mockTx.orderStatusHistory.create.mockResolvedValue({});
      mockTx.order.findUniqueOrThrow.mockResolvedValue(mockOrderWithIncludes);

      await service.createFromCheckout(checkoutData);

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    });
  });

  describe('cancel', () => {
    it('should cancel a PLACED order successfully', async () => {
      const placedOrder = { ...mockOrder, status: 'PLACED' };
      const cancelledOrder = { ...mockOrderWithIncludes, status: 'CANCELLED' };

      mockTx.order.findUnique.mockResolvedValue(placedOrder);
      mockTx.order.updateMany.mockResolvedValue({ count: 1 });
      mockTx.orderStatusHistory.create.mockResolvedValue({});
      mockTx.order.findUniqueOrThrow.mockResolvedValue(cancelledOrder);

      const result = await service.cancel('order-1', 'Customer requested', 'admin-1');

      expect(mockTx.order.findUnique).toHaveBeenCalledWith({ where: { id: 'order-1' } });
      expect(mockTx.order.updateMany).toHaveBeenCalledWith({
        where: { id: 'order-1', status: 'PLACED' },
        data: { status: 'CANCELLED' },
      });
      expect(mockTx.orderStatusHistory.create).toHaveBeenCalledWith({
        data: {
          orderId: 'order-1',
          fromStatus: 'PLACED',
          toStatus: 'CANCELLED',
          note: 'Customer requested',
          changedBy: 'admin-1',
        },
      });
      expect(result).toEqual(cancelledOrder);
    });

    it('should throw OrderStateError when cancelling a CANCELLED order', async () => {
      const cancelledOrder = { ...mockOrder, status: 'CANCELLED' };
      mockTx.order.findUnique.mockResolvedValue(cancelledOrder);

      await expect(service.cancel('order-1')).rejects.toThrow(OrderStateError);
      await expect(service.cancel('order-1')).rejects.toThrow(
        'Cannot transition order from CANCELLED to CANCELLED',
      );

      expect(mockTx.order.updateMany).not.toHaveBeenCalled();
    });

    it('should throw ForbiddenException when cancelling order from different channel', async () => {
      const orderInChannelA = { ...mockOrder, status: 'PLACED', salesChannelId: 'channel-a' };
      (prisma.order.findUnique as jest.Mock).mockResolvedValue(orderInChannelA);

      await expect(service.cancel('order-1', 'reason', 'admin-1', 'channel-b')).rejects.toThrow(
        'Access denied: order belongs to a different channel',
      );
    });

    it('should allow cancelling order from same channel', async () => {
      const orderInChannelA = { ...mockOrder, status: 'PLACED', salesChannelId: 'channel-a' };
      const cancelledOrder = { ...mockOrderWithIncludes, status: 'CANCELLED' };
      (prisma.order.findUnique as jest.Mock).mockResolvedValue(orderInChannelA);

      mockTx.order.findUnique.mockResolvedValue(orderInChannelA);
      mockTx.order.updateMany.mockResolvedValue({ count: 1 });
      mockTx.orderStatusHistory.create.mockResolvedValue({});
      mockTx.order.findUniqueOrThrow.mockResolvedValue(cancelledOrder);

      const result = await service.cancel('order-1', 'reason', 'admin-1', 'channel-a');
      expect(result).toEqual(cancelledOrder);
    });
  });

  describe('transitionStatus', () => {
    it('should transition from PLACED to PAYMENT_PENDING', async () => {
      const placedOrder = { ...mockOrder, status: 'PLACED' };
      const pendingOrder = { ...mockOrderWithIncludes, status: 'PAYMENT_PENDING' };

      mockTx.order.findUnique.mockResolvedValue(placedOrder);
      mockTx.order.updateMany.mockResolvedValue({ count: 1 });
      mockTx.orderStatusHistory.create.mockResolvedValue({});
      mockTx.order.findUniqueOrThrow.mockResolvedValue(pendingOrder);

      const result = await service.transitionStatus(
        'order-1',
        'PAYMENT_PENDING' as any,
        'Awaiting payment',
        'system',
      );

      expect(mockTx.order.updateMany).toHaveBeenCalledWith({
        where: { id: 'order-1', status: 'PLACED' },
        data: { status: 'PAYMENT_PENDING' },
      });
      expect(mockTx.orderStatusHistory.create).toHaveBeenCalledWith({
        data: {
          orderId: 'order-1',
          fromStatus: 'PLACED',
          toStatus: 'PAYMENT_PENDING',
          note: 'Awaiting payment',
          changedBy: 'system',
        },
      });
      expect(result).toEqual(pendingOrder);
    });

    it('should throw OrderStateError on concurrent modification (count === 0)', async () => {
      const placedOrder = { ...mockOrder, status: 'PLACED' };
      mockTx.order.findUnique.mockResolvedValue(placedOrder);
      mockTx.order.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.transitionStatus('order-1', 'CANCELLED' as any)).rejects.toThrow(
        OrderStateError,
      );
      await expect(service.transitionStatus('order-1', 'CANCELLED' as any)).rejects.toThrow(
        'Order status changed concurrently',
      );
    });

    it('should throw OrderStateError for invalid transition with correct currentStatus and allowedTransitions', async () => {
      const paidOrder = { ...mockOrder, status: 'PAID' };
      mockTx.order.findUnique.mockResolvedValue(paidOrder);

      try {
        await service.transitionStatus('order-1', 'COMPLETED' as any);
        fail('Expected OrderStateError to be thrown');
      } catch (error) {
        expect(error).toBeInstanceOf(OrderStateError);
        const orderError = error as OrderStateError;
        expect(orderError.currentStatus).toBe('PAID');
        expect(orderError.allowedTransitions).toEqual([
          'PARTIALLY_FULFILLED',
          'ON_HOLD',
          'CANCELLED',
          'PARTIALLY_REFUNDED',
        ]);
        expect(orderError.message).toBe('Cannot transition order from PAID to COMPLETED');
      }

      expect(mockTx.order.updateMany).not.toHaveBeenCalled();
    });

    it('should throw OrderStateError when order is not found', async () => {
      mockTx.order.findUnique.mockResolvedValue(null);

      try {
        await service.transitionStatus('missing-id', 'CANCELLED' as any);
        fail('Expected OrderStateError to be thrown');
      } catch (error) {
        expect(error).toBeInstanceOf(OrderStateError);
        const orderError = error as OrderStateError;
        expect(orderError.message).toBe('Order not found');
        expect(orderError.currentStatus).toBe('UNKNOWN');
        expect(orderError.allowedTransitions).toEqual([]);
      }
    });

    it('should throw OrderStateError for terminal state REFUNDED', async () => {
      const refundedOrder = { ...mockOrder, status: 'REFUNDED' };
      mockTx.order.findUnique.mockResolvedValue(refundedOrder);

      await expect(service.transitionStatus('order-1', 'CANCELLED' as any)).rejects.toThrow(
        OrderStateError,
      );

      expect(mockTx.order.updateMany).not.toHaveBeenCalled();
    });

    it('should return the fully-loaded order after transition', async () => {
      const placedOrder = { ...mockOrder, status: 'PLACED' };
      mockTx.order.findUnique.mockResolvedValue(placedOrder);
      mockTx.order.updateMany.mockResolvedValue({ count: 1 });
      mockTx.orderStatusHistory.create.mockResolvedValue({});
      mockTx.order.findUniqueOrThrow.mockResolvedValue(mockOrderWithIncludes);

      await service.transitionStatus('order-1', 'CANCELLED' as any);

      expect(mockTx.order.findUniqueOrThrow).toHaveBeenCalledWith({
        where: { id: 'order-1' },
        include: {
          items: true,
          shippingAddress: true,
          billingAddress: true,
          statusHistory: { orderBy: { createdAt: 'desc' } },
        },
      });
    });
  });

  describe('findByCustomer', () => {
    it('should return paginated results for a customer', async () => {
      const orders = [
        { ...mockOrder, id: 'order-1' },
        { ...mockOrder, id: 'order-2' },
      ];
      (prisma.order.count as jest.Mock).mockResolvedValue(2);
      (prisma.order.findMany as jest.Mock).mockResolvedValue(orders);

      const result = await service.findByCustomer('cust-1');

      expect(prisma.order.count).toHaveBeenCalledWith({
        where: { customerId: 'cust-1' },
      });
      expect(prisma.order.findMany).toHaveBeenCalledWith({
        where: { customerId: 'cust-1' },
        include: {
          items: true,
          shippingAddress: true,
          billingAddress: true,
          statusHistory: { orderBy: { createdAt: 'desc' } },
        },
        orderBy: { placedAt: 'desc' },
        take: 21,
      });
      expect(result.orders).toEqual(orders);
      expect(result.totalCount).toBe(2);
      expect(result.hasNextPage).toBe(false);
      expect(result.hasPreviousPage).toBe(false);
      expect(result.startCursor).toBe(encodeCursor('order-1'));
      expect(result.endCursor).toBe(encodeCursor('order-2'));
    });

    it('should handle cursor pagination', async () => {
      const cursor = encodeCursor('order-1');
      const orders = [{ ...mockOrder, id: 'order-2' }];
      (prisma.order.count as jest.Mock).mockResolvedValue(5);
      (prisma.order.findMany as jest.Mock).mockResolvedValue(orders);

      const result = await service.findByCustomer('cust-1', 20, cursor);

      expect(prisma.order.findMany).toHaveBeenCalledWith({
        where: { customerId: 'cust-1' },
        include: {
          items: true,
          shippingAddress: true,
          billingAddress: true,
          statusHistory: { orderBy: { createdAt: 'desc' } },
        },
        orderBy: { placedAt: 'desc' },
        take: 21,
        cursor: { id: decodeCursor(cursor) },
        skip: 1,
      });
      expect(result.hasPreviousPage).toBe(true);
      expect(result.hasNextPage).toBe(false);
    });

    it('should detect hasNextPage when more results exist', async () => {
      const orders = Array.from({ length: 3 }, (_, i) => ({
        ...mockOrder,
        id: `order-${i + 1}`,
      }));
      (prisma.order.count as jest.Mock).mockResolvedValue(5);
      (prisma.order.findMany as jest.Mock).mockResolvedValue(orders);

      const result = await service.findByCustomer('cust-1', 2);

      expect(result.hasNextPage).toBe(true);
      expect(result.orders).toHaveLength(2);
      expect(result.endCursor).toBe(encodeCursor('order-2'));
    });

    it('should filter by status when provided', async () => {
      (prisma.order.count as jest.Mock).mockResolvedValue(0);
      (prisma.order.findMany as jest.Mock).mockResolvedValue([]);

      const result = await service.findByCustomer('cust-1', 20, undefined, 'PAID' as any);

      expect(prisma.order.count).toHaveBeenCalledWith({
        where: { customerId: 'cust-1', status: 'PAID' },
      });
      expect(prisma.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { customerId: 'cust-1', status: 'PAID' },
        }),
      );
      expect(result.startCursor).toBeNull();
      expect(result.endCursor).toBeNull();
    });

    it('should filter by channelId in findByCustomer when provided', async () => {
      (prisma.order.count as jest.Mock).mockResolvedValue(0);
      (prisma.order.findMany as jest.Mock).mockResolvedValue([]);

      await service.findByCustomer('cust-1', 20, undefined, undefined, 'channel-1');

      expect(prisma.order.count).toHaveBeenCalledWith({
        where: { customerId: 'cust-1', salesChannelId: 'channel-1' },
      });
      expect(prisma.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { customerId: 'cust-1', salesChannelId: 'channel-1' },
        }),
      );
    });

    it('should not filter by salesChannelId when channelId is omitted', async () => {
      (prisma.order.count as jest.Mock).mockResolvedValue(0);
      (prisma.order.findMany as jest.Mock).mockResolvedValue([]);

      await service.findByCustomer('cust-1');

      expect(prisma.order.count).toHaveBeenCalledWith({
        where: { customerId: 'cust-1' },
      });
    });
  });

  describe('findById', () => {
    it('should return order when found', async () => {
      (prisma.order.findFirst as jest.Mock).mockResolvedValue(mockOrderWithIncludes);

      const result = await service.findById('order-1');

      expect(prisma.order.findFirst).toHaveBeenCalledWith({
        where: { id: 'order-1' },
        include: {
          items: true,
          shippingAddress: true,
          billingAddress: true,
          statusHistory: { orderBy: { createdAt: 'desc' } },
        },
      });
      expect(result).toEqual(mockOrderWithIncludes);
    });

    it('should return null when order is not found', async () => {
      (prisma.order.findFirst as jest.Mock).mockResolvedValue(null);

      const result = await service.findById('missing-id');

      expect(result).toBeNull();
    });

    it('should filter by salesChannelId when channelId provided in findById', async () => {
      (prisma.order.findFirst as jest.Mock).mockResolvedValue(mockOrderWithIncludes);

      await service.findById('order-1', 'channel-1');

      expect(prisma.order.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'order-1', salesChannelId: 'channel-1' },
        }),
      );
    });

    it('should not filter by salesChannelId when channelId not provided in findById', async () => {
      (prisma.order.findFirst as jest.Mock).mockResolvedValue(mockOrderWithIncludes);

      await service.findById('order-1');

      expect(prisma.order.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'order-1' },
        }),
      );
      const callArg = (prisma.order.findFirst as jest.Mock).mock.calls[0][0];
      expect(callArg.where).not.toHaveProperty('salesChannelId');
    });
  });

  describe('adminList', () => {
    it('should return paginated results without filters', async () => {
      const orders = [
        { ...mockOrder, id: 'order-1' },
        { ...mockOrder, id: 'order-2' },
      ];
      (prisma.order.count as jest.Mock).mockResolvedValue(2);
      (prisma.order.findMany as jest.Mock).mockResolvedValue(orders);

      const result = await service.adminList();

      expect(prisma.order.count).toHaveBeenCalledWith({ where: {} });
      expect(prisma.order.findMany).toHaveBeenCalledWith({
        where: {},
        include: {
          items: true,
          shippingAddress: true,
          billingAddress: true,
          statusHistory: { orderBy: { createdAt: 'desc' } },
        },
        orderBy: { placedAt: 'desc' },
        take: 21,
      });
      expect(result.orders).toEqual(orders);
      expect(result.totalCount).toBe(2);
    });

    it('should filter by status', async () => {
      (prisma.order.count as jest.Mock).mockResolvedValue(0);
      (prisma.order.findMany as jest.Mock).mockResolvedValue([]);

      await service.adminList(20, undefined, 'PLACED' as any);

      expect(prisma.order.count).toHaveBeenCalledWith({
        where: { status: 'PLACED' },
      });
      expect(prisma.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { status: 'PLACED' },
        }),
      );
    });

    it('should filter by date range', async () => {
      const dateFrom = new Date('2026-01-01T00:00:00Z');
      const dateTo = new Date('2026-02-28T23:59:59Z');
      (prisma.order.count as jest.Mock).mockResolvedValue(0);
      (prisma.order.findMany as jest.Mock).mockResolvedValue([]);

      await service.adminList(20, undefined, undefined, dateFrom, dateTo);

      expect(prisma.order.count).toHaveBeenCalledWith({
        where: { placedAt: { gte: dateFrom, lte: dateTo } },
      });
    });

    it('should filter by dateFrom only', async () => {
      const dateFrom = new Date('2026-01-01T00:00:00Z');
      (prisma.order.count as jest.Mock).mockResolvedValue(0);
      (prisma.order.findMany as jest.Mock).mockResolvedValue([]);

      await service.adminList(20, undefined, undefined, dateFrom);

      expect(prisma.order.count).toHaveBeenCalledWith({
        where: { placedAt: { gte: dateFrom } },
      });
    });

    it('should filter by dateTo only', async () => {
      const dateTo = new Date('2026-02-28T23:59:59Z');
      (prisma.order.count as jest.Mock).mockResolvedValue(0);
      (prisma.order.findMany as jest.Mock).mockResolvedValue([]);

      await service.adminList(20, undefined, undefined, undefined, dateTo);

      expect(prisma.order.count).toHaveBeenCalledWith({
        where: { placedAt: { lte: dateTo } },
      });
    });

    it('should combine status and date filters', async () => {
      const dateFrom = new Date('2026-01-01T00:00:00Z');
      (prisma.order.count as jest.Mock).mockResolvedValue(0);
      (prisma.order.findMany as jest.Mock).mockResolvedValue([]);

      await service.adminList(20, undefined, 'PAID' as any, dateFrom);

      expect(prisma.order.count).toHaveBeenCalledWith({
        where: { status: 'PAID', placedAt: { gte: dateFrom } },
      });
    });

    it('should handle cursor pagination', async () => {
      const cursor = encodeCursor('order-5');
      const orders = [{ ...mockOrder, id: 'order-6' }];
      (prisma.order.count as jest.Mock).mockResolvedValue(10);
      (prisma.order.findMany as jest.Mock).mockResolvedValue(orders);

      const result = await service.adminList(20, cursor);

      expect(prisma.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          cursor: { id: decodeCursor(cursor) },
          skip: 1,
        }),
      );
      expect(result.hasPreviousPage).toBe(true);
    });

    it('should detect hasNextPage when more results exist', async () => {
      const orders = Array.from({ length: 6 }, (_, i) => ({
        ...mockOrder,
        id: `order-${i + 1}`,
      }));
      (prisma.order.count as jest.Mock).mockResolvedValue(10);
      (prisma.order.findMany as jest.Mock).mockResolvedValue(orders);

      const result = await service.adminList(5);

      expect(result.hasNextPage).toBe(true);
      expect(result.orders).toHaveLength(5);
    });

    it('should filter by channelId when provided', async () => {
      (prisma.order.count as jest.Mock).mockResolvedValue(0);
      (prisma.order.findMany as jest.Mock).mockResolvedValue([]);

      await service.adminList(20, undefined, undefined, undefined, undefined, 'channel-1');

      expect(prisma.order.count).toHaveBeenCalledWith({
        where: { salesChannelId: 'channel-1' },
      });
      expect(prisma.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { salesChannelId: 'channel-1' },
        }),
      );
    });

    it('should not filter by salesChannelId when channelId is omitted in adminList', async () => {
      (prisma.order.count as jest.Mock).mockResolvedValue(0);
      (prisma.order.findMany as jest.Mock).mockResolvedValue([]);

      await service.adminList();

      expect(prisma.order.count).toHaveBeenCalledWith({ where: {} });
    });
  });
});
