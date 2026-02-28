import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { RedisService } from '../../../common/redis/redis.service.js';
import { AppConfigService } from '../../../common/config/config.service.js';
import { GUEST_SESSION_PREFIX } from '../constants/auth.constants.js';

@Injectable()
export class GuestSessionService {
  private readonly ttl: number;

  constructor(
    private readonly redis: RedisService,
    private readonly config: AppConfigService,
  ) {
    this.ttl = config.get('GUEST_SESSION_TTL');
  }

  async create(): Promise<string> {
    const token = randomUUID();
    await this.redis.set(`${GUEST_SESSION_PREFIX}${token}`, '1', 'EX', this.ttl);
    return token;
  }

  async validate(token: string): Promise<boolean> {
    const exists = await this.redis.exists(`${GUEST_SESSION_PREFIX}${token}`);
    return exists === 1;
  }

  async extend(token: string): Promise<void> {
    await this.redis.expire(`${GUEST_SESSION_PREFIX}${token}`, this.ttl);
  }

  async destroy(token: string): Promise<void> {
    await this.redis.del(`${GUEST_SESSION_PREFIX}${token}`);
  }
}
