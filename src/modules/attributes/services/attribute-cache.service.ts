import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from '../../../common/redis/redis.service.js';
import { parseWithDates } from '../../../common/utils/json-reviver.js';

@Injectable()
export class AttributeCacheService {
  private readonly logger = new Logger(AttributeCacheService.name);
  private readonly PREFIX = 'efluxcom:attr:';
  private readonly TTL = 3600; // 1 hour

  constructor(private readonly redis: RedisService) {}

  async getList(page: number, limit: number): Promise<unknown | null> {
    const data = await this.redis.get(`${this.PREFIX}list:${page}:${limit}`);
    return this.safeParse(data);
  }

  async setList(page: number, limit: number, result: unknown): Promise<void> {
    await this.redis.set(
      `${this.PREFIX}list:${page}:${limit}`,
      JSON.stringify(result),
      'EX',
      this.TTL,
    );
  }

  async getById(id: string): Promise<unknown | null> {
    const data = await this.redis.get(`${this.PREFIX}id:${id}`);
    return this.safeParse(data);
  }

  async getBySlug(slug: string): Promise<unknown | null> {
    const data = await this.redis.get(`${this.PREFIX}slug:${slug}`);
    return this.safeParse(data);
  }

  async setOne(id: string, slug: string, definition: unknown): Promise<void> {
    const serialized = JSON.stringify(definition);
    const pipeline = this.redis.pipeline();
    pipeline.set(`${this.PREFIX}id:${id}`, serialized, 'EX', this.TTL);
    pipeline.set(`${this.PREFIX}slug:${slug}`, serialized, 'EX', this.TTL);
    await pipeline.exec();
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
    this.logger.debug('Invalidated all attribute cache keys');
  }

  private safeParse(data: string | null): unknown | null {
    try {
      return parseWithDates(data);
    } catch {
      this.logger.warn('Cache parse error for attribute key, treating as miss');
      return null;
    }
  }
}
