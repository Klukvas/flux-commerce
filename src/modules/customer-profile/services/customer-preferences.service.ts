import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../common/database/prisma.service.js';
import type { CustomerPreference, Prisma } from '@prisma/client';

export interface UpdatePreferencesInput {
  readonly locale?: string;
  readonly currencyCode?: string;
  readonly marketingOptIn?: boolean;
  readonly preferencesJson?: unknown;
}

@Injectable()
export class CustomerPreferencesService {
  constructor(private readonly prisma: PrismaService) {}

  async get(customerId: string): Promise<CustomerPreference | null> {
    return this.prisma.customerPreference.findUnique({
      where: { customerId },
    });
  }

  async upsert(customerId: string, input: UpdatePreferencesInput): Promise<CustomerPreference> {
    return this.prisma.customerPreference.upsert({
      where: { customerId },
      create: {
        customerId,
        locale: input.locale ?? 'en-US',
        currencyCode: input.currencyCode ?? 'USD',
        marketingOptIn: input.marketingOptIn ?? false,
        preferencesJson: input.preferencesJson as Prisma.InputJsonValue,
      },
      update: {
        ...(input.locale !== undefined && { locale: input.locale }),
        ...(input.currencyCode !== undefined && { currencyCode: input.currencyCode }),
        ...(input.marketingOptIn !== undefined && { marketingOptIn: input.marketingOptIn }),
        ...(input.preferencesJson !== undefined && {
          preferencesJson: input.preferencesJson as Prisma.InputJsonValue,
        }),
      },
    });
  }
}
