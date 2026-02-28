import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../common/database/prisma.service.js';
import type { Customer } from '@prisma/client';

export interface UpdateProfileData {
  readonly firstName?: string;
  readonly lastName?: string;
  readonly phone?: string;
}

const PROFILE_INCLUDE = {
  addresses: {
    where: { deletedAt: null },
    orderBy: { createdAt: 'desc' as const },
  },
  preferences: true,
} as const;

@Injectable()
export class CustomerProfileService {
  private readonly logger = new Logger(CustomerProfileService.name);

  constructor(private readonly prisma: PrismaService) {}

  async getProfile(customerId: string): Promise<Customer | null> {
    return this.prisma.customer.findFirst({
      where: { id: customerId, deletedAt: null },
      include: PROFILE_INCLUDE,
    });
  }

  async updateProfile(customerId: string, input: UpdateProfileData): Promise<Customer | null> {
    try {
      return await this.prisma.customer.update({
        where: { id: customerId },
        data: {
          ...(input.firstName !== undefined && { firstName: input.firstName }),
          ...(input.lastName !== undefined && { lastName: input.lastName }),
          ...(input.phone !== undefined && { phone: input.phone }),
        },
        include: PROFILE_INCLUDE,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        return null;
      }
      throw error;
    }
  }
}
