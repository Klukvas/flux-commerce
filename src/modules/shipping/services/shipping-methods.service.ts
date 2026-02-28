import { Injectable, Logger } from '@nestjs/common';
import type { ShippingMethod } from '@prisma/client';
import { PrismaService } from '../../../common/database/prisma.service.js';

export interface CreateShippingMethodData {
  readonly name: string;
  readonly description?: string;
  readonly carrier?: string;
  readonly minDeliveryDays?: number;
  readonly maxDeliveryDays?: number;
}

@Injectable()
export class ShippingMethodsService {
  private readonly logger = new Logger(ShippingMethodsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<ShippingMethod[]> {
    return this.prisma.shippingMethod.findMany({ orderBy: { name: 'asc' } });
  }

  async findById(id: string): Promise<ShippingMethod | null> {
    return this.prisma.shippingMethod.findUnique({ where: { id } });
  }

  async findActive(): Promise<ShippingMethod[]> {
    return this.prisma.shippingMethod.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
  }

  async create(data: CreateShippingMethodData): Promise<ShippingMethod> {
    const method = await this.prisma.shippingMethod.create({ data });
    this.logger.log(`Created shipping method "${method.name}" (${method.id})`);
    return method;
  }
}
