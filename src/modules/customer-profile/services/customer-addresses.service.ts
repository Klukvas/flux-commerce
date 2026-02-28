import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../common/database/prisma.service.js';
import type { CustomerAddress } from '@prisma/client';

export interface CreateAddressInput {
  readonly label?: string;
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
  readonly isDefaultShipping?: boolean;
  readonly isDefaultBilling?: boolean;
}

export interface UpdateAddressInput {
  readonly label?: string;
  readonly firstName?: string;
  readonly lastName?: string;
  readonly company?: string;
  readonly line1?: string;
  readonly line2?: string;
  readonly city?: string;
  readonly state?: string;
  readonly postalCode?: string;
  readonly countryCode?: string;
  readonly phone?: string;
  readonly isDefaultShipping?: boolean;
  readonly isDefaultBilling?: boolean;
}

@Injectable()
export class CustomerAddressesService {
  private readonly logger = new Logger(CustomerAddressesService.name);

  constructor(private readonly prisma: PrismaService) {}

  async findAll(customerId: string): Promise<CustomerAddress[]> {
    return this.prisma.customerAddress.findMany({
      where: { customerId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findById(id: string, customerId: string): Promise<CustomerAddress | null> {
    return this.prisma.customerAddress.findFirst({
      where: { id, customerId, deletedAt: null },
    });
  }

  async create(customerId: string, input: CreateAddressInput): Promise<CustomerAddress> {
    return this.prisma.$transaction(async (tx) => {
      // Unset existing defaults if needed
      if (input.isDefaultShipping) {
        await tx.customerAddress.updateMany({
          where: { customerId, isDefaultShipping: true, deletedAt: null },
          data: { isDefaultShipping: false },
        });
      }

      if (input.isDefaultBilling) {
        await tx.customerAddress.updateMany({
          where: { customerId, isDefaultBilling: true, deletedAt: null },
          data: { isDefaultBilling: false },
        });
      }

      return tx.customerAddress.create({
        data: {
          customerId,
          label: input.label,
          firstName: input.firstName,
          lastName: input.lastName,
          company: input.company,
          line1: input.line1,
          line2: input.line2,
          city: input.city,
          state: input.state,
          postalCode: input.postalCode,
          countryCode: input.countryCode,
          phone: input.phone,
          isDefaultShipping: input.isDefaultShipping ?? false,
          isDefaultBilling: input.isDefaultBilling ?? false,
        },
      });
    });
  }

  async update(
    id: string,
    customerId: string,
    input: UpdateAddressInput,
  ): Promise<CustomerAddress | null> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.customerAddress.findFirst({
        where: { id, customerId, deletedAt: null },
      });
      if (!existing) return null;

      // Unset existing defaults if needed
      if (input.isDefaultShipping) {
        await tx.customerAddress.updateMany({
          where: { customerId, isDefaultShipping: true, deletedAt: null, id: { not: id } },
          data: { isDefaultShipping: false },
        });
      }

      if (input.isDefaultBilling) {
        await tx.customerAddress.updateMany({
          where: { customerId, isDefaultBilling: true, deletedAt: null, id: { not: id } },
          data: { isDefaultBilling: false },
        });
      }

      return tx.customerAddress.update({
        where: { id },
        data: {
          ...(input.label !== undefined && { label: input.label }),
          ...(input.firstName !== undefined && { firstName: input.firstName }),
          ...(input.lastName !== undefined && { lastName: input.lastName }),
          ...(input.company !== undefined && { company: input.company }),
          ...(input.line1 !== undefined && { line1: input.line1 }),
          ...(input.line2 !== undefined && { line2: input.line2 }),
          ...(input.city !== undefined && { city: input.city }),
          ...(input.state !== undefined && { state: input.state }),
          ...(input.postalCode !== undefined && { postalCode: input.postalCode }),
          ...(input.countryCode !== undefined && { countryCode: input.countryCode }),
          ...(input.phone !== undefined && { phone: input.phone }),
          ...(input.isDefaultShipping !== undefined && {
            isDefaultShipping: input.isDefaultShipping,
          }),
          ...(input.isDefaultBilling !== undefined && { isDefaultBilling: input.isDefaultBilling }),
        },
      });
    });
  }

  async delete(id: string, customerId: string): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.customerAddress.findFirst({
        where: { id, customerId, deletedAt: null },
      });
      if (!existing) return false;

      await tx.customerAddress.update({
        where: { id },
        data: { deletedAt: new Date() },
      });

      this.logger.log(`Deleted address: ${id} for customer: ${customerId}`);
      return true;
    });
  }
}
