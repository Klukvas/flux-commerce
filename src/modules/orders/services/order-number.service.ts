import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../common/database/prisma.service.js';

const ALPHANUM = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const MAX_RETRIES = 5;

@Injectable()
export class OrderNumberService {
  private readonly logger = new Logger(OrderNumberService.name);

  constructor(private readonly prisma: PrismaService) {}

  async generate(): Promise<string> {
    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
      const number = this.buildNumber();

      const existing = await this.prisma.order.findUnique({
        where: { number },
        select: { id: true },
      });

      if (!existing) return number;

      this.logger.warn(`Order number collision on ${number}, retrying (attempt ${attempt + 1})`);
    }

    throw new Error('Failed to generate unique order number after max retries');
  }

  private buildNumber(): string {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const random = Array.from(
      { length: 4 },
      () => ALPHANUM[Math.floor(Math.random() * ALPHANUM.length)],
    ).join('');

    return `ORD-${yyyy}${mm}${dd}-${random}`;
  }
}
