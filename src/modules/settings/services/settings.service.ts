import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { RedisService } from '../../../common/redis/redis.service.js';
import { SETTINGS_CACHE_PREFIX, SETTINGS_CACHE_TTL } from '../constants/settings.constants.js';
import type { StoreSettings } from '@prisma/client';

const DEFAULT_QUERY_LIMIT = 100;

@Injectable()
export class SettingsService {
  private readonly logger = new Logger(SettingsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly events: EventEmitter2,
  ) {}

  async get(key: string): Promise<StoreSettings | null> {
    const cached = await this.redis.get(`${SETTINGS_CACHE_PREFIX}${key}`);
    if (cached) {
      return JSON.parse(cached) as StoreSettings;
    }

    const setting = await this.prisma.storeSettings.findUnique({ where: { key } });
    if (setting) {
      await this.redis.set(
        `${SETTINGS_CACHE_PREFIX}${key}`,
        JSON.stringify(setting),
        'EX',
        SETTINGS_CACHE_TTL,
      );
    }

    return setting;
  }

  async getByGroup(group: string, limit: number = DEFAULT_QUERY_LIMIT): Promise<StoreSettings[]> {
    return this.prisma.storeSettings.findMany({
      where: { group },
      take: Math.min(limit, DEFAULT_QUERY_LIMIT),
      orderBy: { key: 'asc' },
    });
  }

  async getPublic(): Promise<StoreSettings[]> {
    return this.prisma.storeSettings.findMany({
      where: { isPublic: true },
      take: DEFAULT_QUERY_LIMIT,
      orderBy: { key: 'asc' },
    });
  }

  async getAll(limit: number = DEFAULT_QUERY_LIMIT): Promise<StoreSettings[]> {
    return this.prisma.storeSettings.findMany({
      take: Math.min(limit, DEFAULT_QUERY_LIMIT),
      orderBy: { key: 'asc' },
    });
  }

  async set(
    key: string,
    value: unknown,
    group: string = 'general',
    isPublic: boolean = false,
  ): Promise<StoreSettings> {
    const setting = await this.prisma.storeSettings.upsert({
      where: { key },
      create: { key, value: value as never, group, isPublic },
      update: { value: value as never, group, isPublic },
    });

    await this.invalidateCache(key);
    this.events.emit('settings.updated', { key, value });

    return setting;
  }

  async delete(key: string): Promise<void> {
    await this.prisma.storeSettings.deleteMany({ where: { key } });
    await this.invalidateCache(key);
    this.events.emit('settings.updated', { key, value: null });
  }

  private async invalidateCache(key: string): Promise<void> {
    await this.redis.del(`${SETTINGS_CACHE_PREFIX}${key}`);
  }
}
