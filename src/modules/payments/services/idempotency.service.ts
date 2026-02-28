import { Injectable, Logger } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import type { IdempotencyKey } from '@prisma/client';
import { PrismaService } from '../../../common/database/prisma.service.js';

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

export interface IdempotencyCheckResult {
  readonly existing: boolean;
  readonly key: IdempotencyKey;
}

@Injectable()
export class IdempotencyService {
  private readonly logger = new Logger(IdempotencyService.name);

  constructor(private readonly prisma: PrismaService) {}

  static hashRequest(body: unknown): string {
    return createHash('sha256').update(JSON.stringify(body)).digest('hex');
  }

  async checkOrCreate(
    key: string,
    method: string,
    requestHash: string,
    userId?: string,
  ): Promise<IdempotencyCheckResult> {
    try {
      const created = await this.prisma.idempotencyKey.create({
        data: {
          key,
          method,
          requestHash,
          userId,
          expiresAt: new Date(Date.now() + TWENTY_FOUR_HOURS_MS),
        },
      });

      return { existing: false, key: created };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const existing = await this.prisma.idempotencyKey.findUniqueOrThrow({
          where: { key },
        });

        if (existing.requestHash !== requestHash) {
          throw new Error('Idempotency key reused with different request body');
        }

        return { existing: existing.responseBody != null, key: existing };
      }
      throw error;
    }
  }

  async saveResponse(key: string, status: number, body: unknown): Promise<void> {
    await this.prisma.idempotencyKey.update({
      where: { key },
      data: {
        responseStatus: status,
        responseBody: body as Prisma.InputJsonValue,
      },
    });
  }

  async cleanupExpired(): Promise<number> {
    const result = await this.prisma.idempotencyKey.deleteMany({
      where: { expiresAt: { lt: new Date() } },
    });

    if (result.count > 0) {
      this.logger.log(`Cleaned up ${result.count} expired idempotency keys`);
    }

    return result.count;
  }
}
