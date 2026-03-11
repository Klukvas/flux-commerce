import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from '../../../common/redis/redis.service.js';
import { parseWithDates } from '../../../common/utils/json-reviver.js';
import type { CachedChannelData } from '../../../common/graphql/gql-context.type.js';

@Injectable()
export class SalesChannelCacheService {
  private readonly logger = new Logger(SalesChannelCacheService.name);
  private readonly PREFIX = 'efluxcom:sales-channel:';
  private readonly TTL = 3600; // 1 hour

  constructor(private readonly redis: RedisService) {}

  async getByKeyHash(keyHash: string): Promise<CachedChannelData | null> {
    const data = await this.redis.get(`${this.PREFIX}key:${keyHash}`);
    return this.safeParse(data);
  }

  async getById(id: string): Promise<CachedChannelData | null> {
    const data = await this.redis.get(`${this.PREFIX}id:${id}`);
    return this.safeParse(data);
  }

  async setByKeyHash(keyHash: string, channel: CachedChannelData): Promise<void> {
    const serialized = JSON.stringify(channel);
    await this.redis.set(`${this.PREFIX}key:${keyHash}`, serialized, 'EX', this.TTL);
  }

  async setById(id: string, channel: CachedChannelData): Promise<void> {
    const serialized = JSON.stringify(channel);
    await this.redis.set(`${this.PREFIX}id:${id}`, serialized, 'EX', this.TTL);
  }

  async invalidateByKeyHash(keyHash: string): Promise<void> {
    await this.redis.del(`${this.PREFIX}key:${keyHash}`);
    this.logger.debug(`Invalidated sales channel cache for key hash: ${keyHash.slice(0, 8)}...`);
  }

  async invalidateById(id: string): Promise<void> {
    await this.redis.del(`${this.PREFIX}id:${id}`);
    this.logger.debug(`Invalidated sales channel cache: ${id}`);
  }

  async invalidateAll(): Promise<void> {
    let cursor = '0';
    do {
      const [nextCursor, keys] = await this.redis.scan(
        Number(cursor),
        'MATCH',
        `${this.PREFIX}*`,
        'COUNT',
        100,
      );
      cursor = nextCursor;
      if (keys.length > 0) {
        await this.redis.del(...keys);
      }
    } while (cursor !== '0');
    this.logger.debug('Invalidated all sales channel cache keys');
  }

  private safeParse(data: string | null): CachedChannelData | null {
    try {
      return parseWithDates(data) as CachedChannelData | null;
    } catch {
      this.logger.warn('Cache parse error for sales channel key, treating as miss');
      return null;
    }
  }
}
