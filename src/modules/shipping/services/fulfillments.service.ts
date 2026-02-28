import { Injectable, Logger } from '@nestjs/common';
import type { Fulfillment, FulfillmentStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { BusinessError } from '../../../common/errors/business.error.js';

export class FulfillmentError extends BusinessError {
  readonly code = 'FULFILLMENT_ERROR';
}

export interface CreateFulfillmentData {
  readonly orderId: string;
  readonly items: ReadonlyArray<{ readonly orderItemId: string; readonly quantity: number }>;
  readonly trackingNumber?: string;
  readonly trackingUrl?: string;
  readonly warehouseId?: string;
  readonly shippingMethodId?: string;
}

const FULFILLMENT_TRANSITIONS: Record<FulfillmentStatus, FulfillmentStatus[]> = {
  PENDING: ['PROCESSING', 'SHIPPED', 'CANCELLED'],
  PROCESSING: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED', 'CANCELLED'],
  DELIVERED: [],
  CANCELLED: [],
};

@Injectable()
export class FulfillmentsService {
  private readonly logger = new Logger(FulfillmentsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async create(data: CreateFulfillmentData): Promise<Fulfillment> {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: data.orderId },
        include: { items: true },
      });

      if (!order) {
        throw new FulfillmentError(`Order ${data.orderId} not found`);
      }

      const validOrderItemIds = new Set(order.items.map((i: { id: string }) => i.id));
      for (const item of data.items) {
        if (!validOrderItemIds.has(item.orderItemId)) {
          throw new FulfillmentError(
            `Order item ${item.orderItemId} does not belong to order ${data.orderId}`,
          );
        }
      }

      const fulfillment = await tx.fulfillment.create({
        data: {
          orderId: data.orderId,
          status: 'PENDING',
          warehouseId: data.warehouseId,
          shippingMethodId: data.shippingMethodId,
          trackingNumber: data.trackingNumber,
          trackingUrl: data.trackingUrl,
        },
      });

      await tx.fulfillmentItem.createMany({
        data: data.items.map((item) => ({
          fulfillmentId: fulfillment.id,
          orderItemId: item.orderItemId,
          quantity: item.quantity,
        })),
      });

      this.logger.log(`Created fulfillment ${fulfillment.id} for order ${data.orderId}`);

      return tx.fulfillment.findUniqueOrThrow({
        where: { id: fulfillment.id },
        include: { items: true },
      });
    });
  }

  async updateStatus(id: string, status: FulfillmentStatus): Promise<Fulfillment | null> {
    return this.prisma.$transaction(async (tx) => {
      const fulfillment = await tx.fulfillment.findUnique({ where: { id } });
      if (!fulfillment) return null;

      const allowed = FULFILLMENT_TRANSITIONS[fulfillment.status] ?? [];
      if (!allowed.includes(status)) {
        throw new FulfillmentError(
          `Cannot transition fulfillment from ${fulfillment.status} to ${status}`,
        );
      }

      const updateData: Prisma.FulfillmentUpdateInput = { status };
      if (status === 'SHIPPED') updateData.shippedAt = new Date();
      if (status === 'DELIVERED') updateData.deliveredAt = new Date();

      const updated = await tx.fulfillment.update({
        where: { id },
        data: updateData,
        include: { items: true },
      });

      this.logger.log(`Updated fulfillment ${id} status to ${status}`);
      return updated;
    });
  }

  async addTracking(
    id: string,
    trackingNumber: string,
    trackingUrl?: string,
  ): Promise<Fulfillment | null> {
    const fulfillment = await this.prisma.fulfillment.findUnique({ where: { id } });
    if (!fulfillment) return null;

    return this.prisma.fulfillment.update({
      where: { id },
      data: { trackingNumber, trackingUrl },
      include: { items: true },
    });
  }

  async findByOrderId(orderId: string): Promise<Fulfillment[]> {
    return this.prisma.fulfillment.findMany({
      where: { orderId },
      include: { items: true },
      orderBy: { createdAt: 'desc' },
    });
  }
}
