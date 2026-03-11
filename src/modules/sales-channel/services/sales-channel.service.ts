import { Injectable, Logger } from '@nestjs/common';
import { createHash, randomBytes } from 'crypto';
import type { SalesChannel, SalesChannelApiKey, Prisma } from '@prisma/client';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { NotFoundError } from '../../../common/errors/not-found.error.js';
import { ValidationError } from '../../../common/errors/validation.error.js';
import { SalesChannelError } from '../../../common/errors/sales-channel.error.js';
import type { CachedChannelData } from '../../../common/graphql/gql-context.type.js';
import { SalesChannelCacheService } from './sales-channel-cache.service.js';

const API_KEY_PREFIX = 'sc_pk_';

export interface CreateSalesChannelData {
  readonly name: string;
  readonly slug: string;
  readonly description?: string;
  readonly defaultCurrencyCode?: string;
  readonly defaultLocale?: string;
  readonly metadata?: unknown;
}

export interface UpdateSalesChannelData {
  readonly name?: string;
  readonly slug?: string;
  readonly description?: string | null;
  readonly defaultCurrencyCode?: string;
  readonly defaultLocale?: string;
  readonly isActive?: boolean;
  readonly metadata?: unknown;
}

export interface CreateApiKeyResult {
  readonly apiKey: SalesChannelApiKey;
  readonly rawKey: string;
}

function hashKey(rawKey: string): string {
  return createHash('sha256').update(rawKey).digest('hex');
}

function generateRawKey(): string {
  return `${API_KEY_PREFIX}${randomBytes(16).toString('hex')}`;
}

function toCachedData(channel: SalesChannel): CachedChannelData {
  return {
    id: channel.id,
    name: channel.name,
    slug: channel.slug,
    defaultCurrencyCode: channel.defaultCurrencyCode,
    defaultLocale: channel.defaultLocale,
    isActive: channel.isActive,
    metadata: channel.metadata,
  };
}

@Injectable()
export class SalesChannelService {
  private readonly logger = new Logger(SalesChannelService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: SalesChannelCacheService,
  ) {}

  async resolveByApiKey(rawKey: string): Promise<CachedChannelData | null> {
    const keyHash = hashKey(rawKey);

    const cached = await this.cache.getByKeyHash(keyHash);
    if (cached) {
      this.touchLastUsed(keyHash);
      return cached;
    }

    const apiKeyRecord = await this.prisma.salesChannelApiKey.findUnique({
      where: { keyHash },
      include: { salesChannel: true },
    });

    if (!apiKeyRecord) {
      return null;
    }

    if (!apiKeyRecord.isActive) {
      return null;
    }

    if (apiKeyRecord.expiresAt && apiKeyRecord.expiresAt < new Date()) {
      return null;
    }

    if (!apiKeyRecord.salesChannel.isActive) {
      return null;
    }

    const channelData = toCachedData(apiKeyRecord.salesChannel);
    await this.cache.setByKeyHash(keyHash, channelData);
    this.touchLastUsed(keyHash);

    return channelData;
  }

  async resolveById(channelId: string): Promise<CachedChannelData | null> {
    const cached = await this.cache.getById(channelId);
    if (cached) return cached;

    const channel = await this.prisma.salesChannel.findUnique({
      where: { id: channelId },
    });

    if (!channel || !channel.isActive) {
      return null;
    }

    const channelData = toCachedData(channel);
    await this.cache.setById(channelId, channelData);
    return channelData;
  }

  async findAll(): Promise<SalesChannel[]> {
    return this.prisma.salesChannel.findMany({
      orderBy: { name: 'asc' },
      include: { apiKeys: true },
    });
  }

  async findById(id: string): Promise<SalesChannel | null> {
    return this.prisma.salesChannel.findUnique({
      where: { id },
      include: { apiKeys: true },
    });
  }

  async create(data: CreateSalesChannelData): Promise<SalesChannel> {
    const existing = await this.prisma.salesChannel.findFirst({
      where: { OR: [{ name: data.name }, { slug: data.slug }] },
    });

    if (existing) {
      const field = existing.name === data.name ? 'name' : 'slug';
      throw new ValidationError([
        { field, message: `Sales channel with this ${field} already exists` },
      ]);
    }

    const channel = await this.prisma.salesChannel.create({
      data: {
        name: data.name,
        slug: data.slug,
        description: data.description,
        defaultCurrencyCode: data.defaultCurrencyCode ?? 'USD',
        defaultLocale: data.defaultLocale ?? 'en-US',
        metadata: data.metadata as Prisma.InputJsonValue,
      },
      include: { apiKeys: true },
    });

    this.logger.log(`Created sales channel: ${channel.name} (${channel.id})`);
    return channel;
  }

  async update(id: string, data: UpdateSalesChannelData): Promise<SalesChannel> {
    const existing = await this.prisma.salesChannel.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError('SalesChannel', id);
    }

    if (data.name && data.name !== existing.name) {
      const duplicate = await this.prisma.salesChannel.findUnique({ where: { name: data.name } });
      if (duplicate) {
        throw new ValidationError([
          { field: 'name', message: 'Sales channel with this name already exists' },
        ]);
      }
    }

    if (data.slug && data.slug !== existing.slug) {
      const duplicate = await this.prisma.salesChannel.findUnique({ where: { slug: data.slug } });
      if (duplicate) {
        throw new ValidationError([
          { field: 'slug', message: 'Sales channel with this slug already exists' },
        ]);
      }
    }

    const channel = await this.prisma.salesChannel.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.slug !== undefined ? { slug: data.slug } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.defaultCurrencyCode !== undefined
          ? { defaultCurrencyCode: data.defaultCurrencyCode }
          : {}),
        ...(data.defaultLocale !== undefined ? { defaultLocale: data.defaultLocale } : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        ...(data.metadata !== undefined
          ? { metadata: data.metadata as Prisma.InputJsonValue }
          : {}),
      },
      include: { apiKeys: true },
    });

    await this.cache.invalidateById(id);
    await this.invalidateChannelKeysCacheEntries(id);
    this.logger.log(`Updated sales channel: ${channel.name} (${channel.id})`);
    return channel;
  }

  async delete(id: string): Promise<SalesChannel> {
    const existing = await this.prisma.salesChannel.findUnique({
      where: { id },
      include: { apiKeys: true },
    });

    if (!existing) {
      throw new NotFoundError('SalesChannel', id);
    }

    await this.prisma.salesChannel.delete({ where: { id } });
    await this.cache.invalidateById(id);
    await this.invalidateChannelKeysCacheEntries(id);
    this.logger.log(`Deleted sales channel: ${existing.name} (${id})`);
    return existing;
  }

  async createApiKey(channelId: string, label?: string): Promise<CreateApiKeyResult> {
    const channel = await this.prisma.salesChannel.findUnique({ where: { id: channelId } });
    if (!channel) {
      throw new NotFoundError('SalesChannel', channelId);
    }

    const rawKey = generateRawKey();
    const keyHash = hashKey(rawKey);
    const keyPrefix = rawKey.slice(0, 8);

    const apiKey = await this.prisma.salesChannelApiKey.create({
      data: {
        salesChannelId: channelId,
        keyPrefix,
        keyHash,
        label,
      },
    });

    this.logger.log(`Created API key ${keyPrefix}... for channel ${channel.name}`);
    return { apiKey, rawKey };
  }

  async findApiKeyById(keyId: string): Promise<SalesChannelApiKey | null> {
    return this.prisma.salesChannelApiKey.findUnique({ where: { id: keyId } });
  }

  async revokeApiKey(keyId: string): Promise<SalesChannelApiKey> {
    const apiKey = await this.prisma.salesChannelApiKey.findUnique({ where: { id: keyId } });
    if (!apiKey) {
      throw new NotFoundError('SalesChannelApiKey', keyId);
    }

    if (!apiKey.isActive) {
      throw new SalesChannelError('API key is already revoked');
    }

    const revoked = await this.prisma.salesChannelApiKey.update({
      where: { id: keyId },
      data: { isActive: false },
    });

    await this.cache.invalidateByKeyHash(apiKey.keyHash);
    this.logger.log(`Revoked API key ${apiKey.keyPrefix}... (${keyId})`);
    return revoked;
  }

  // ── Channel Assignment ────────────────────────────────────

  async assignProductsToChannel(channelId: string, productIds: readonly string[]): Promise<number> {
    await this.ensureChannelExists(channelId);
    const data = productIds.map((productId) => ({ productId, salesChannelId: channelId }));
    const result = await this.prisma.productSalesChannel.createMany({ data, skipDuplicates: true });
    this.logger.log(`Assigned ${result.count} products to channel ${channelId}`);
    return result.count;
  }

  async removeProductsFromChannel(
    channelId: string,
    productIds: readonly string[],
  ): Promise<number> {
    await this.ensureChannelExists(channelId);
    const result = await this.prisma.productSalesChannel.deleteMany({
      where: { salesChannelId: channelId, productId: { in: [...productIds] } },
    });
    this.logger.log(`Removed ${result.count} products from channel ${channelId}`);
    return result.count;
  }

  async assignCategoriesToChannel(
    channelId: string,
    categoryIds: readonly string[],
  ): Promise<number> {
    await this.ensureChannelExists(channelId);
    const data = categoryIds.map((categoryId) => ({ categoryId, salesChannelId: channelId }));
    const result = await this.prisma.categorySalesChannel.createMany({
      data,
      skipDuplicates: true,
    });
    this.logger.log(`Assigned ${result.count} categories to channel ${channelId}`);
    return result.count;
  }

  async removeCategoriesFromChannel(
    channelId: string,
    categoryIds: readonly string[],
  ): Promise<number> {
    await this.ensureChannelExists(channelId);
    const result = await this.prisma.categorySalesChannel.deleteMany({
      where: { salesChannelId: channelId, categoryId: { in: [...categoryIds] } },
    });
    this.logger.log(`Removed ${result.count} categories from channel ${channelId}`);
    return result.count;
  }

  async assignCollectionsToChannel(
    channelId: string,
    collectionIds: readonly string[],
  ): Promise<number> {
    await this.ensureChannelExists(channelId);
    const data = collectionIds.map((collectionId) => ({ collectionId, salesChannelId: channelId }));
    const result = await this.prisma.collectionSalesChannel.createMany({
      data,
      skipDuplicates: true,
    });
    this.logger.log(`Assigned ${result.count} collections to channel ${channelId}`);
    return result.count;
  }

  async removeCollectionsFromChannel(
    channelId: string,
    collectionIds: readonly string[],
  ): Promise<number> {
    await this.ensureChannelExists(channelId);
    const result = await this.prisma.collectionSalesChannel.deleteMany({
      where: { salesChannelId: channelId, collectionId: { in: [...collectionIds] } },
    });
    this.logger.log(`Removed ${result.count} collections from channel ${channelId}`);
    return result.count;
  }

  async assignShippingMethodsToChannel(
    channelId: string,
    methodIds: readonly string[],
  ): Promise<number> {
    await this.ensureChannelExists(channelId);
    const data = methodIds.map((shippingMethodId) => ({
      shippingMethodId,
      salesChannelId: channelId,
    }));
    const result = await this.prisma.shippingMethodSalesChannel.createMany({
      data,
      skipDuplicates: true,
    });
    this.logger.log(`Assigned ${result.count} shipping methods to channel ${channelId}`);
    return result.count;
  }

  async removeShippingMethodsFromChannel(
    channelId: string,
    methodIds: readonly string[],
  ): Promise<number> {
    await this.ensureChannelExists(channelId);
    const result = await this.prisma.shippingMethodSalesChannel.deleteMany({
      where: { salesChannelId: channelId, shippingMethodId: { in: [...methodIds] } },
    });
    this.logger.log(`Removed ${result.count} shipping methods from channel ${channelId}`);
    return result.count;
  }

  // ── Private Helpers ──────────────────────────────────────

  private async ensureChannelExists(channelId: string): Promise<void> {
    const channel = await this.prisma.salesChannel.findUnique({ where: { id: channelId } });
    if (!channel) {
      throw new NotFoundError('SalesChannel', channelId);
    }
  }

  private touchLastUsed(keyHash: string): void {
    this.prisma.salesChannelApiKey
      .updateMany({
        where: { keyHash },
        data: { lastUsedAt: new Date() },
      })
      .catch((err: unknown) => {
        this.logger.warn(`Failed to update lastUsedAt for key: ${String(err)}`);
      });
  }

  private async invalidateChannelKeysCacheEntries(channelId: string): Promise<void> {
    const keys = await this.prisma.salesChannelApiKey.findMany({
      where: { salesChannelId: channelId },
      select: { keyHash: true },
    });

    await Promise.all(keys.map((key) => this.cache.invalidateByKeyHash(key.keyHash)));
  }
}
