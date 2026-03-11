import { Injectable } from '@nestjs/common';
import { RedisService } from '../../../common/redis/redis.service.js';
import { parseWithDates } from '../../../common/utils/json-reviver.js';

@Injectable()
export class CartCacheService {
  private readonly PREFIX = 'cart:';
  private readonly TTL = 1800; // 30 minutes

  constructor(private readonly redis: RedisService) {}

  async get(token: string): Promise<unknown | null> {
    const data = await this.redis.get(`${this.PREFIX}${token}`);
    return parseWithDates(data);
  }

  async set(token: string, cart: unknown): Promise<void> {
    await this.redis.set(`${this.PREFIX}${token}`, JSON.stringify(cart), 'EX', this.TTL);
  }

  async invalidate(token: string): Promise<void> {
    await this.redis.del(`${this.PREFIX}${token}`);
  }
}
