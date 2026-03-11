import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from '../../../common/redis/redis.service.js';
import { parseWithDates } from '../../../common/utils/json-reviver.js';

@Injectable()
export class CategoryCacheService {
  private readonly logger = new Logger(CategoryCacheService.name);
  private readonly PREFIX = 'efluxcom:category:';
  private readonly TTL = 3600; // 1 hour

  constructor(private readonly redis: RedisService) {}

  async getTree(parentId: string | null): Promise<unknown | null> {
    const key = `${this.PREFIX}tree:${parentId ?? 'root'}`;
    const data = await this.redis.get(key);
    return this.safeParse(data);
  }

  async setTree(parentId: string | null, categories: unknown): Promise<void> {
    const key = `${this.PREFIX}tree:${parentId ?? 'root'}`;
    await this.redis.set(key, JSON.stringify(categories), 'EX', this.TTL);
  }

  async getById(id: string): Promise<unknown | null> {
    const data = await this.redis.get(`${this.PREFIX}id:${id}`);
    return this.safeParse(data);
  }

  async getBySlug(slug: string): Promise<unknown | null> {
    const data = await this.redis.get(`${this.PREFIX}slug:${slug}`);
    return this.safeParse(data);
  }

  async setOne(id: string, slug: string, category: unknown): Promise<void> {
    const serialized = JSON.stringify(category);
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
    this.logger.debug('Invalidated all category cache keys');
  }

  private safeParse(data: string | null): unknown | null {
    try {
      return parseWithDates(data);
    } catch {
      this.logger.warn('Cache parse error for category key, treating as miss');
      return null;
    }
  }
}
