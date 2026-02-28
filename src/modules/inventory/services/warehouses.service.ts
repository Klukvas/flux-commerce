import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { BusinessError } from '../../../common/errors/business.error.js';
import type { Warehouse } from '@prisma/client';

export class WarehouseError extends BusinessError {
  readonly code = 'WAREHOUSE_ERROR';
}

export interface CreateWarehouseData {
  readonly name: string;
  readonly code: string;
  readonly address1?: string;
  readonly address2?: string;
  readonly city?: string;
  readonly state?: string;
  readonly postalCode?: string;
  readonly countryCode?: string;
  readonly isActive?: boolean;
  readonly priority?: number;
}

export interface UpdateWarehouseData {
  readonly name?: string;
  readonly address1?: string;
  readonly address2?: string;
  readonly city?: string;
  readonly state?: string;
  readonly postalCode?: string;
  readonly countryCode?: string;
  readonly isActive?: boolean;
  readonly priority?: number;
}

@Injectable()
export class WarehousesService {
  private readonly logger = new Logger(WarehousesService.name);

  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<Warehouse[]> {
    return this.prisma.warehouse.findMany({
      orderBy: { priority: 'asc' },
    });
  }

  async findById(id: string): Promise<Warehouse | null> {
    return this.prisma.warehouse.findUnique({
      where: { id },
    });
  }

  async create(input: CreateWarehouseData): Promise<Warehouse> {
    try {
      const warehouse = await this.prisma.warehouse.create({
        data: {
          name: input.name,
          code: input.code,
          address1: input.address1,
          address2: input.address2,
          city: input.city,
          state: input.state,
          postalCode: input.postalCode,
          countryCode: input.countryCode,
          isActive: input.isActive ?? true,
          priority: input.priority ?? 0,
        },
      });

      this.logger.log(`Created warehouse: ${warehouse.name} (${warehouse.code})`);
      return warehouse;
    } catch (error) {
      if (
        error instanceof Error &&
        'code' in error &&
        (error as { code: string }).code === 'P2002'
      ) {
        throw new WarehouseError(`Warehouse with code "${input.code}" already exists`);
      }
      throw error;
    }
  }

  async update(id: string, input: UpdateWarehouseData): Promise<Warehouse | null> {
    const existing = await this.prisma.warehouse.findUnique({
      where: { id },
    });
    if (!existing) return null;

    const warehouse = await this.prisma.warehouse.update({
      where: { id },
      data: {
        ...(input.name !== undefined && { name: input.name }),
        ...(input.address1 !== undefined && { address1: input.address1 }),
        ...(input.address2 !== undefined && { address2: input.address2 }),
        ...(input.city !== undefined && { city: input.city }),
        ...(input.state !== undefined && { state: input.state }),
        ...(input.postalCode !== undefined && { postalCode: input.postalCode }),
        ...(input.countryCode !== undefined && { countryCode: input.countryCode }),
        ...(input.isActive !== undefined && { isActive: input.isActive }),
        ...(input.priority !== undefined && { priority: input.priority }),
      },
    });

    this.logger.log(`Updated warehouse: ${warehouse.name} (${warehouse.code})`);
    return warehouse;
  }

  async delete(id: string): Promise<boolean> {
    const existing = await this.prisma.warehouse.findUnique({
      where: { id },
    });
    if (!existing) return false;

    await this.prisma.warehouse.delete({ where: { id } });

    this.logger.log(`Deleted warehouse: ${existing.name} (${existing.code})`);
    return true;
  }
}
