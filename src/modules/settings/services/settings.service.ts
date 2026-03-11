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

  async get(key: string, channelId?: string): Promise<StoreSettings | null> {
    const cacheKey = this.buildCacheKey(key, channelId);
    const cached = await this.redis.get(cacheKey);
    if (cached) {
      return JSON.parse(cached) as StoreSettings;
    }

    const setting = await this.prisma.storeSettings.findFirst({
      where: { key, salesChannelId: channelId ?? null },
    });
    if (setting) {
      await this.redis.set(cacheKey, JSON.stringify(setting), 'EX', SETTINGS_CACHE_TTL);
    }

    return setting;
  }

  async getByGroup(
    group: string,
    limit: number = DEFAULT_QUERY_LIMIT,
    channelId?: string,
  ): Promise<StoreSettings[]> {
    return this.prisma.storeSettings.findMany({
      where: { group, ...this.channelFilter(channelId) },
      take: Math.min(limit, DEFAULT_QUERY_LIMIT),
      orderBy: { key: 'asc' },
    });
  }

  async getPublic(channelId?: string): Promise<StoreSettings[]> {
    return this.prisma.storeSettings.findMany({
      where: { isPublic: true, ...this.channelFilter(channelId) },
      take: DEFAULT_QUERY_LIMIT,
      orderBy: { key: 'asc' },
    });
  }

  async getAll(limit: number = DEFAULT_QUERY_LIMIT, channelId?: string): Promise<StoreSettings[]> {
    return this.prisma.storeSettings.findMany({
      where: this.channelFilter(channelId),
      take: Math.min(limit, DEFAULT_QUERY_LIMIT),
      orderBy: { key: 'asc' },
    });
  }

  async set(
    key: string,
    value: unknown,
    group: string = 'general',
    isPublic: boolean = false,
    channelId?: string,
  ): Promise<StoreSettings> {
    const salesChannelId = channelId ?? null;

    const existing = await this.prisma.storeSettings.findFirst({
      where: { key, salesChannelId },
    });

    const setting = existing
      ? await this.prisma.storeSettings.update({
          where: { id: existing.id },
          data: { value: value as never, group, isPublic },
        })
      : await this.prisma.storeSettings.create({
          data: { key, value: value as never, group, isPublic, salesChannelId },
        });

    await this.invalidateCache(key, channelId);
    this.events.emit('settings.updated', { key, value, channelId });

    return setting;
  }

  async delete(key: string, channelId?: string): Promise<void> {
    await this.prisma.storeSettings.deleteMany({
      where: { key, salesChannelId: channelId ?? null },
    });
    await this.invalidateCache(key, channelId);
    this.events.emit('settings.updated', { key, value: null, channelId });
  }

  /** When channelId is set, include both channel-specific AND global (null) settings */
  private channelFilter(channelId?: string): Record<string, unknown> {
    if (!channelId) return {};
    return { OR: [{ salesChannelId: channelId }, { salesChannelId: null }] };
  }

  private buildCacheKey(key: string, channelId?: string): string {
    const prefix = channelId ? `${channelId}:` : '';
    return `${SETTINGS_CACHE_PREFIX}${prefix}${key}`;
  }

  private async invalidateCache(key: string, channelId?: string): Promise<void> {
    await this.redis.del(this.buildCacheKey(key, channelId));
  }
}
