import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from '../../../common/redis/redis.service.js';
import { parseWithDates } from '../../../common/utils/json-reviver.js';

@Injectable()
export class ProductCacheService {
  private readonly logger = new Logger(ProductCacheService.name);
  private readonly PREFIX = 'efluxcom:product:';
  private readonly TTL = 3600; // 1 hour

  constructor(private readonly redis: RedisService) {}

  async getById(id: string): Promise<unknown | null> {
    const data = await this.redis.get(`${this.PREFIX}id:${id}`);
    return this.safeParse(data);
  }

  async getBySlug(slug: string): Promise<unknown | null> {
    const data = await this.redis.get(`${this.PREFIX}slug:${slug}`);
    return this.safeParse(data);
  }

  async set(id: string, slug: string, product: unknown): Promise<void> {
    const serialized = JSON.stringify(product);
    const pipeline = this.redis.pipeline();
    pipeline.set(`${this.PREFIX}id:${id}`, serialized, 'EX', this.TTL);
    pipeline.set(`${this.PREFIX}slug:${slug}`, serialized, 'EX', this.TTL);
    await pipeline.exec();
  }

  async invalidate(id: string, slug: string, channelId?: string): Promise<void> {
    const pipeline = this.redis.pipeline();
    pipeline.del(`${this.PREFIX}id:${id}`);
    pipeline.del(`${this.PREFIX}slug:${slug}`);
    if (channelId) {
      pipeline.del(`${this.PREFIX}id:${channelId}:${id}`);
      pipeline.del(`${this.PREFIX}slug:${channelId}:${slug}`);
    } else {
      // No channelId — scan and delete all channel-scoped keys for this product
      const idKeys = await this.scanKeys(`${this.PREFIX}id:*:${id}`);
      const slugKeys = await this.scanKeys(`${this.PREFIX}slug:*:${slug}`);
      const allKeys = [...idKeys, ...slugKeys];
      if (allKeys.length > 0) {
        for (const key of allKeys) {
          pipeline.del(key);
        }
      }
    }
    await pipeline.exec();
    this.logger.debug(`Invalidated product cache: ${id} / ${slug}`);
  }

  private async scanKeys(pattern: string): Promise<string[]> {
    const keys: string[] = [];
    let cursor = '0';
    do {
      const [nextCursor, batch] = await this.redis.scan(
        Number(cursor),
        'MATCH',
        pattern,
        'COUNT',
        100,
      );
      cursor = nextCursor;
      keys.push(...batch);
    } while (cursor !== '0');
    return keys;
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
    this.logger.debug('Invalidated all product cache keys');
  }

  private safeParse(data: string | null): unknown | null {
    try {
      return parseWithDates(data);
    } catch {
      this.logger.warn('Cache parse error for product key, treating as miss');
      return null;
    }
  }
}
