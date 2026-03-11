import { Injectable, ForbiddenException, Logger } from '@nestjs/common';
import type { Order, OrderStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { OrderStateError } from '../../../common/errors/order-state.error.js';
import { encodeCursor, decodeCursor } from '../../../common/graphql/cursor-page-info.type.js';
import { OrderNumberService } from './order-number.service.js';
import { EventOutboxService } from '../../events/services/event-outbox.service.js';

const ORDER_INCLUDE = {
  items: true,
  shippingAddress: true,
  billingAddress: true,
  statusHistory: { orderBy: { createdAt: 'desc' as const } },
} as const;

const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PLACED: ['PAYMENT_PENDING', 'CANCELLED'],
  PAYMENT_PENDING: ['PAID', 'CANCELLED'],
  PAID: ['PARTIALLY_FULFILLED', 'ON_HOLD', 'CANCELLED', 'PARTIALLY_REFUNDED'],
  PARTIALLY_FULFILLED: ['FULFILLED', 'ON_HOLD'],
  FULFILLED: ['COMPLETED', 'PARTIALLY_REFUNDED'],
  COMPLETED: ['PARTIALLY_REFUNDED'],
  PARTIALLY_REFUNDED: ['REFUNDED'],
  ON_HOLD: ['PAID', 'CANCELLED'],
  CANCELLED: [],
  REFUNDED: [],
};

export interface CreateOrderFromCheckoutData {
  readonly customerId?: string;
  readonly salesChannelId?: string;
  readonly email: string;
  readonly shippingAddress: AddressData;
  readonly billingAddress: AddressData;
  readonly shippingMethodName: string;
  readonly items: ReadonlyArray<OrderItemData>;
  readonly subtotal: number;
  readonly shippingTotal: number;
  readonly taxTotal: number;
  readonly discountTotal: number;
  readonly grandTotal: number;
  readonly currencyCode: string;
}

export interface AddressData {
  readonly firstName: string;
  readonly lastName: string;
  readonly company?: string;
  readonly line1: string;
  readonly line2?: string;
  readonly city: string;
  readonly state?: string;
  readonly postalCode: string;
  readonly countryCode: string;
  readonly phone?: string;
}

export interface OrderItemData {
  readonly variantId?: string;
  readonly sku: string;
  readonly productName: string;
  readonly variantName: string;
  readonly quantity: number;
  readonly unitPrice: number;
  readonly taxAmount: number;
  readonly discountAmount: number;
  readonly lineTotal: number;
}

export interface PaginatedOrders {
  readonly orders: Order[];
  readonly totalCount: number;
  readonly hasNextPage: boolean;
  readonly hasPreviousPage: boolean;
  readonly startCursor: string | null;
  readonly endCursor: string | null;
}

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly orderNumber: OrderNumberService,
    private readonly outbox: EventOutboxService,
  ) {}

  async createFromCheckout(data: CreateOrderFromCheckoutData): Promise<Order> {
    return this.prisma.$transaction(async (tx) => {
      const number = await this.orderNumber.generate();

      const shippingAddress = await tx.orderAddressSnapshot.create({
        data: data.shippingAddress,
      });

      const billingAddress = await tx.orderAddressSnapshot.create({
        data: data.billingAddress,
      });

      const order = await tx.order.create({
        data: {
          number,
          customerId: data.customerId,
          salesChannelId: data.salesChannelId,
          email: data.email,
          status: 'PLACED',
          shippingAddressId: shippingAddress.id,
          billingAddressId: billingAddress.id,
          shippingMethodName: data.shippingMethodName,
          subtotal: data.subtotal,
          shippingTotal: data.shippingTotal,
          taxTotal: data.taxTotal,
          discountTotal: data.discountTotal,
          grandTotal: data.grandTotal,
          currencyCode: data.currencyCode,
        },
      });

      for (const item of data.items) {
        await tx.orderItem.create({
          data: {
            orderId: order.id,
            variantId: item.variantId,
            sku: item.sku,
            productName: item.productName,
            variantName: item.variantName,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            taxAmount: item.taxAmount,
            discountAmount: item.discountAmount,
            lineTotal: item.lineTotal,
          },
        });
      }

      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          fromStatus: null,
          toStatus: 'PLACED',
          note: 'Order placed from checkout',
        },
      });

      await this.outbox.create(tx, {
        eventType: 'order.placed',
        aggregateType: 'order',
        aggregateId: order.id,
        payload: {
          orderId: order.id,
          orderNumber: number,
          email: data.email,
          grandTotal: data.grandTotal,
          currencyCode: data.currencyCode,
          salesChannelId: data.salesChannelId ?? null,
        },
      });

      this.logger.log(`Created order ${number} (${order.id})`);

      return tx.order.findUniqueOrThrow({
        where: { id: order.id },
        include: ORDER_INCLUDE,
      });
    });
  }

  async cancel(
    orderId: string,
    reason?: string,
    changedBy?: string,
    channelId?: string,
  ): Promise<Order> {
    if (channelId) {
      const order = await this.prisma.order.findUnique({ where: { id: orderId } });
      if (order && order.salesChannelId !== channelId) {
        throw new ForbiddenException('Access denied: order belongs to a different channel');
      }
    }
    return this.transitionStatus(orderId, 'CANCELLED', reason, changedBy);
  }

  async transitionStatus(
    orderId: string,
    toStatus: OrderStatus,
    note?: string,
    changedBy?: string,
  ): Promise<Order> {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { id: orderId } });
      if (!order) {
        throw new OrderStateError('Order not found', 'UNKNOWN', []);
      }

      const allowed = ALLOWED_TRANSITIONS[order.status] ?? [];
      if (!allowed.includes(toStatus)) {
        throw new OrderStateError(
          `Cannot transition order from ${order.status} to ${toStatus}`,
          order.status,
          allowed,
        );
      }

      // Atomic update — only succeeds if status hasn't changed since the read
      const updated = await tx.order.updateMany({
        where: { id: orderId, status: order.status },
        data: { status: toStatus },
      });

      if (updated.count === 0) {
        throw new OrderStateError('Order status changed concurrently', order.status, allowed);
      }

      await tx.orderStatusHistory.create({
        data: {
          orderId,
          fromStatus: order.status,
          toStatus,
          note,
          changedBy,
        },
      });

      this.logger.log(`Order ${order.number} transitioned ${order.status} → ${toStatus}`);

      return tx.order.findUniqueOrThrow({
        where: { id: orderId },
        include: ORDER_INCLUDE,
      });
    });
  }

  async findByCustomer(
    customerId: string,
    first: number = 20,
    after?: string,
    status?: OrderStatus,
    channelId?: string,
  ): Promise<PaginatedOrders> {
    const where: Prisma.OrderWhereInput = { customerId };
    if (status) where.status = status;
    if (channelId) where.salesChannelId = channelId;

    const totalCount = await this.prisma.order.count({ where });

    let cursor: { id: string } | undefined;
    if (after) {
      cursor = { id: decodeCursor(after) };
    }

    const orders = await this.prisma.order.findMany({
      where,
      include: ORDER_INCLUDE,
      orderBy: { placedAt: 'desc' },
      take: first + 1,
      ...(cursor ? { cursor, skip: 1 } : {}),
    });

    const hasNextPage = orders.length > first;
    const pageOrders = hasNextPage ? orders.slice(0, first) : orders;

    return {
      orders: pageOrders,
      totalCount,
      hasNextPage,
      hasPreviousPage: !!after,
      startCursor: pageOrders.length > 0 ? encodeCursor(pageOrders[0].id) : null,
      endCursor: pageOrders.length > 0 ? encodeCursor(pageOrders[pageOrders.length - 1].id) : null,
    };
  }

  async findById(orderId: string, channelId?: string): Promise<Order | null> {
    return this.prisma.order.findFirst({
      where: {
        id: orderId,
        ...(channelId ? { salesChannelId: channelId } : {}),
      },
      include: ORDER_INCLUDE,
    });
  }

  async adminList(
    first: number = 20,
    after?: string,
    status?: OrderStatus,
    dateFrom?: Date,
    dateTo?: Date,
    channelId?: string,
    search?: string,
  ): Promise<PaginatedOrders> {
    const where: Prisma.OrderWhereInput = {};
    if (status) where.status = status;
    if (channelId) where.salesChannelId = channelId;
    if (dateFrom || dateTo) {
      where.placedAt = {};
      if (dateFrom) where.placedAt.gte = dateFrom;
      if (dateTo) where.placedAt.lte = dateTo;
    }
    if (search) {
      const term = search.trim();
      where.OR = [
        { number: { contains: term, mode: 'insensitive' } },
        { email: { contains: term, mode: 'insensitive' } },
      ];
    }

    const totalCount = await this.prisma.order.count({ where });

    let cursor: { id: string } | undefined;
    if (after) {
      cursor = { id: decodeCursor(after) };
    }

    const orders = await this.prisma.order.findMany({
      where,
      include: ORDER_INCLUDE,
      orderBy: { placedAt: 'desc' },
      take: first + 1,
      ...(cursor ? { cursor, skip: 1 } : {}),
    });

    const hasNextPage = orders.length > first;
    const pageOrders = hasNextPage ? orders.slice(0, first) : orders;

    return {
      orders: pageOrders,
      totalCount,
      hasNextPage,
      hasPreviousPage: !!after,
      startCursor: pageOrders.length > 0 ? encodeCursor(pageOrders[0].id) : null,
      endCursor: pageOrders.length > 0 ? encodeCursor(pageOrders[pageOrders.length - 1].id) : null,
    };
  }
}
