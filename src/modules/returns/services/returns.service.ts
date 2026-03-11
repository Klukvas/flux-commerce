import { Injectable, Logger } from '@nestjs/common';
import type { ReturnRequest, ReturnRequestStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { ReturnStateError } from '../../../common/errors/return-state.error.js';
import { NotFoundError } from '../../../common/errors/not-found.error.js';
import { ValidationError } from '../../../common/errors/validation.error.js';
import { encodeCursor, decodeCursor } from '../../../common/graphql/cursor-page-info.type.js';
import { EventOutboxService } from '../../events/services/event-outbox.service.js';

const RETURN_INCLUDE = {
  items: true,
  shipment: true,
} as const;

const RETURNABLE_ORDER_STATUSES = ['FULFILLED', 'COMPLETED', 'PARTIALLY_REFUNDED'] as const;

const ALLOWED_TRANSITIONS: Record<ReturnRequestStatus, readonly ReturnRequestStatus[]> = {
  REQUESTED: ['APPROVED', 'REJECTED', 'CANCELLED'],
  APPROVED: ['ITEMS_SHIPPED', 'CANCELLED'],
  REJECTED: [],
  ITEMS_SHIPPED: ['ITEMS_RECEIVED', 'CANCELLED'],
  ITEMS_RECEIVED: ['INSPECTING', 'CANCELLED'],
  INSPECTING: ['REFUND_ISSUED', 'CANCELLED'],
  REFUND_ISSUED: [],
  CANCELLED: [],
};

const EVENT_MAP: Partial<Record<ReturnRequestStatus, string>> = {
  REQUESTED: 'return.requested',
  APPROVED: 'return.approved',
  ITEMS_SHIPPED: 'return.shipped',
  ITEMS_RECEIVED: 'return.received',
  INSPECTING: 'return.inspected',
  REFUND_ISSUED: 'return.closed',
  REJECTED: 'return.closed',
  CANCELLED: 'return.closed',
};

export interface CreateReturnRequestData {
  readonly orderId: string;
  readonly customerId?: string;
  readonly reason: string;
  readonly items: ReadonlyArray<{
    readonly orderItemId: string;
    readonly quantity: number;
    readonly reason: string;
    readonly note?: string;
  }>;
}

export interface PaginatedReturns {
  readonly returns: ReturnRequest[];
  readonly totalCount: number;
  readonly hasNextPage: boolean;
  readonly hasPreviousPage: boolean;
  readonly startCursor: string | null;
  readonly endCursor: string | null;
}

@Injectable()
export class ReturnsService {
  private readonly logger = new Logger(ReturnsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly outbox: EventOutboxService,
  ) {}

  async createReturnRequest(data: CreateReturnRequestData): Promise<ReturnRequest> {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: data.orderId },
        include: { items: true },
      });

      if (!order) {
        throw new NotFoundError('Order', data.orderId);
      }

      if (
        !RETURNABLE_ORDER_STATUSES.includes(
          order.status as (typeof RETURNABLE_ORDER_STATUSES)[number],
        )
      ) {
        throw new ValidationError([
          { field: 'orderId', message: `Order status ${order.status} is not eligible for return` },
        ]);
      }

      const orderItemMap = new Map(order.items.map((item) => [item.id, item]));

      // Validate items and quantities
      for (const item of data.items) {
        const orderItem = orderItemMap.get(item.orderItemId);
        if (!orderItem) {
          throw new ValidationError([
            { field: 'items', message: `Order item ${item.orderItemId} not found in order` },
          ]);
        }

        // Check already-returned quantities
        const existingReturnedQty = await tx.returnItem.aggregate({
          where: {
            orderItemId: item.orderItemId,
            returnRequest: {
              status: { notIn: ['CANCELLED', 'REJECTED'] },
            },
          },
          _sum: { quantity: true },
        });

        const alreadyReturned = existingReturnedQty._sum.quantity ?? 0;
        const remainingQty = orderItem.quantity - alreadyReturned;

        if (item.quantity > remainingQty) {
          throw new ValidationError([
            {
              field: 'items',
              message: `Cannot return ${item.quantity} of item ${item.orderItemId}, only ${remainingQty} remaining`,
            },
          ]);
        }
      }

      const returnRequest = await tx.returnRequest.create({
        data: {
          orderId: data.orderId,
          customerId: data.customerId,
          salesChannelId: order.salesChannelId,
          status: 'REQUESTED',
          reason: data.reason,
          items: {
            create: data.items.map((item) => ({
              orderItemId: item.orderItemId,
              quantity: item.quantity,
              reason: item.reason as Prisma.EnumReturnItemReasonFieldUpdateOperationsInput['set'] &
                string,
              note: item.note,
            })),
          },
        },
        include: RETURN_INCLUDE,
      });

      await this.outbox.create(tx, {
        eventType: 'return.requested',
        aggregateType: 'return',
        aggregateId: returnRequest.id,
        payload: {
          returnRequestId: returnRequest.id,
          orderId: data.orderId,
          customerId: data.customerId,
          itemCount: data.items.length,
          salesChannelId: order.salesChannelId ?? null,
        },
      });

      this.logger.log(`Created return request ${returnRequest.id} for order ${data.orderId}`);

      return returnRequest;
    });
  }

  async transitionStatus(
    id: string,
    toStatus: ReturnRequestStatus,
    adminNotes?: string,
  ): Promise<ReturnRequest> {
    return this.prisma.$transaction(async (tx) => {
      const returnRequest = await tx.returnRequest.findUnique({
        where: { id },
        include: RETURN_INCLUDE,
      });

      if (!returnRequest) {
        throw new NotFoundError('ReturnRequest', id);
      }

      const allowed = ALLOWED_TRANSITIONS[returnRequest.status] ?? [];
      if (!allowed.includes(toStatus)) {
        throw new ReturnStateError(
          `Cannot transition return from ${returnRequest.status} to ${toStatus}`,
          returnRequest.status,
          [...allowed],
        );
      }

      const updated = await tx.returnRequest.updateMany({
        where: { id, status: returnRequest.status },
        data: {
          status: toStatus,
          ...(adminNotes !== undefined ? { adminNotes } : {}),
        },
      });

      if (updated.count === 0) {
        throw new ReturnStateError(
          'Return request status changed concurrently',
          returnRequest.status,
          [...allowed],
        );
      }

      const eventType = EVENT_MAP[toStatus];
      if (eventType) {
        const payload: Record<string, unknown> = {
          returnRequestId: id,
          orderId: returnRequest.orderId,
          fromStatus: returnRequest.status,
          toStatus,
          salesChannelId: (returnRequest as { salesChannelId?: string }).salesChannelId ?? null,
        };

        if (toStatus === 'REFUND_ISSUED') payload.outcome = 'refunded';
        if (toStatus === 'REJECTED') payload.outcome = 'rejected';
        if (toStatus === 'CANCELLED') payload.outcome = 'cancelled';

        await this.outbox.create(tx, {
          eventType,
          aggregateType: 'return',
          aggregateId: id,
          payload,
        });
      }

      this.logger.log(`Return ${id} transitioned ${returnRequest.status} → ${toStatus}`);

      return tx.returnRequest.findUniqueOrThrow({
        where: { id },
        include: RETURN_INCLUDE,
      });
    });
  }

  async approve(id: string, adminNotes?: string): Promise<ReturnRequest> {
    return this.transitionStatus(id, 'APPROVED', adminNotes);
  }

  async reject(id: string, adminNotes: string): Promise<ReturnRequest> {
    return this.transitionStatus(id, 'REJECTED', adminNotes);
  }

  async cancel(id: string, reason?: string): Promise<ReturnRequest> {
    return this.transitionStatus(id, 'CANCELLED', reason);
  }

  async recordShipment(
    id: string,
    carrier: string,
    trackingNumber: string,
  ): Promise<ReturnRequest> {
    return this.prisma.$transaction(async (tx) => {
      const returnRequest = await tx.returnRequest.findUnique({
        where: { id },
      });

      if (!returnRequest) {
        throw new NotFoundError('ReturnRequest', id);
      }

      const allowed = ALLOWED_TRANSITIONS[returnRequest.status] ?? [];
      if (!allowed.includes('ITEMS_SHIPPED')) {
        throw new ReturnStateError(
          `Cannot record shipment for return in status ${returnRequest.status}`,
          returnRequest.status,
          [...allowed],
        );
      }

      const updated = await tx.returnRequest.updateMany({
        where: { id, status: returnRequest.status },
        data: { status: 'ITEMS_SHIPPED' },
      });

      if (updated.count === 0) {
        throw new ReturnStateError(
          'Return request status changed concurrently',
          returnRequest.status,
          [...allowed],
        );
      }

      await tx.returnShipment.create({
        data: {
          returnRequestId: id,
          carrier,
          trackingNumber,
          shippedAt: new Date(),
        },
      });

      await this.outbox.create(tx, {
        eventType: 'return.shipped',
        aggregateType: 'return',
        aggregateId: id,
        payload: {
          returnRequestId: id,
          orderId: returnRequest.orderId,
          carrier,
          trackingNumber,
        },
      });

      this.logger.log(`Shipment recorded for return ${id}: ${carrier} / ${trackingNumber}`);

      return tx.returnRequest.findUniqueOrThrow({
        where: { id },
        include: RETURN_INCLUDE,
      });
    });
  }

  async receiveShipment(id: string): Promise<ReturnRequest> {
    return this.prisma.$transaction(async (tx) => {
      const returnRequest = await tx.returnRequest.findUnique({
        where: { id },
        include: { shipment: true },
      });

      if (!returnRequest) {
        throw new NotFoundError('ReturnRequest', id);
      }

      const allowed = ALLOWED_TRANSITIONS[returnRequest.status] ?? [];
      if (!allowed.includes('ITEMS_RECEIVED')) {
        throw new ReturnStateError(
          `Cannot receive shipment for return in status ${returnRequest.status}`,
          returnRequest.status,
          [...allowed],
        );
      }

      const updated = await tx.returnRequest.updateMany({
        where: { id, status: returnRequest.status },
        data: { status: 'ITEMS_RECEIVED' },
      });

      if (updated.count === 0) {
        throw new ReturnStateError(
          'Return request status changed concurrently',
          returnRequest.status,
          [...allowed],
        );
      }

      if (returnRequest.shipment) {
        await tx.returnShipment.update({
          where: { id: returnRequest.shipment.id },
          data: { receivedAt: new Date() },
        });
      }

      await this.outbox.create(tx, {
        eventType: 'return.received',
        aggregateType: 'return',
        aggregateId: id,
        payload: {
          returnRequestId: id,
          orderId: returnRequest.orderId,
        },
      });

      this.logger.log(`Shipment received for return ${id}`);

      return tx.returnRequest.findUniqueOrThrow({
        where: { id },
        include: RETURN_INCLUDE,
      });
    });
  }

  async findById(id: string, channelId?: string): Promise<ReturnRequest | null> {
    return this.prisma.returnRequest.findFirst({
      where: {
        id,
        ...(channelId ? { salesChannelId: channelId } : {}),
      },
      include: RETURN_INCLUDE,
    });
  }

  async findByCustomer(
    customerId: string,
    first: number = 20,
    after?: string,
    status?: ReturnRequestStatus,
    channelId?: string,
  ): Promise<PaginatedReturns> {
    const where: Prisma.ReturnRequestWhereInput = {
      customerId,
      ...(status ? { status } : {}),
      ...(channelId ? { salesChannelId: channelId } : {}),
    };

    const totalCount = await this.prisma.returnRequest.count({ where });

    let cursor: { id: string } | undefined;
    if (after) {
      cursor = { id: decodeCursor(after) };
    }

    const returns = await this.prisma.returnRequest.findMany({
      where,
      include: RETURN_INCLUDE,
      orderBy: { createdAt: 'desc' },
      take: first + 1,
      ...(cursor ? { cursor, skip: 1 } : {}),
    });

    const hasNextPage = returns.length > first;
    const pageReturns = hasNextPage ? returns.slice(0, first) : returns;

    return {
      returns: pageReturns,
      totalCount,
      hasNextPage,
      hasPreviousPage: !!after,
      startCursor: pageReturns.length > 0 ? encodeCursor(pageReturns[0].id) : null,
      endCursor:
        pageReturns.length > 0 ? encodeCursor(pageReturns[pageReturns.length - 1].id) : null,
    };
  }

  async adminList(
    first: number = 20,
    after?: string,
    status?: ReturnRequestStatus,
    orderId?: string,
    dateFrom?: Date,
    dateTo?: Date,
    channelId?: string,
  ): Promise<PaginatedReturns> {
    const createdAt =
      dateFrom || dateTo
        ? { ...(dateFrom ? { gte: dateFrom } : {}), ...(dateTo ? { lte: dateTo } : {}) }
        : undefined;

    const where: Prisma.ReturnRequestWhereInput = {
      ...(status ? { status } : {}),
      ...(orderId ? { orderId } : {}),
      ...(createdAt ? { createdAt } : {}),
      ...(channelId ? { salesChannelId: channelId } : {}),
    };

    const totalCount = await this.prisma.returnRequest.count({ where });

    let cursor: { id: string } | undefined;
    if (after) {
      cursor = { id: decodeCursor(after) };
    }

    const returns = await this.prisma.returnRequest.findMany({
      where,
      include: RETURN_INCLUDE,
      orderBy: { createdAt: 'desc' },
      take: first + 1,
      ...(cursor ? { cursor, skip: 1 } : {}),
    });

    const hasNextPage = returns.length > first;
    const pageReturns = hasNextPage ? returns.slice(0, first) : returns;

    return {
      returns: pageReturns,
      totalCount,
      hasNextPage,
      hasPreviousPage: !!after,
      startCursor: pageReturns.length > 0 ? encodeCursor(pageReturns[0].id) : null,
      endCursor:
        pageReturns.length > 0 ? encodeCursor(pageReturns[pageReturns.length - 1].id) : null,
    };
  }
}
