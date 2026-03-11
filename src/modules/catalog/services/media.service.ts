import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { StorageService } from '../../../common/storage/storage.service.js';
import { ProductCacheService } from './product-cache.service.js';
import { generateId } from '../../../common/utils/generate-id.js';
import { MIME_TO_EXTENSION, type AllowedMimeType } from '../dto/upload-media.input.js';
import type { MediaAsset } from '@prisma/client';

export interface RequestUploadInput {
  readonly fileName: string;
  readonly mimeType: string;
  readonly productId?: string;
  readonly variantId?: string;
}

export interface UploadResult {
  readonly mediaAsset: MediaAsset;
  readonly uploadUrl: string;
}

@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly productCache: ProductCacheService,
  ) {}

  async requestUpload(input: RequestUploadInput): Promise<UploadResult> {
    const fileId = generateId();
    // Derive extension from validated MIME type — never from user-controlled fileName
    const extension = MIME_TO_EXTENSION[input.mimeType as AllowedMimeType] ?? '';
    const s3Key = `media/${fileId}${extension ? `.${extension}` : ''}`;

    // Wrap aggregate + create in a transaction to avoid position race conditions
    const mediaAsset = await this.prisma.$transaction(async (tx) => {
      const maxPosition = await tx.mediaAsset.aggregate({
        _max: { position: true },
        where: {
          ...(input.productId && { productId: input.productId }),
          ...(input.variantId && { variantId: input.variantId }),
        },
      });

      return tx.mediaAsset.create({
        data: {
          url: s3Key,
          mimeType: input.mimeType,
          productId: input.productId,
          variantId: input.variantId,
          position: (maxPosition._max.position ?? -1) + 1,
          type: this.resolveMediaType(input.mimeType),
        },
      });
    });

    const uploadUrl = await this.storage.getSignedUploadUrl(s3Key, input.mimeType);

    await this.invalidateProductCache(input.productId, input.variantId);
    this.logger.log(`Requested upload for media asset: ${mediaAsset.id}`);
    return { mediaAsset, uploadUrl };
  }

  async confirmUpload(id: string): Promise<MediaAsset | null> {
    const mediaAsset = await this.prisma.mediaAsset.findUnique({ where: { id } });
    if (!mediaAsset) return null;

    // Verify the file exists in S3 and capture metadata
    const head = await this.storage.headObject(mediaAsset.url).catch(() => null);
    if (!head) {
      this.logger.warn(`S3 object not found for media asset ${id}: ${mediaAsset.url}`);
      return null;
    }

    const updated = await this.prisma.mediaAsset.update({
      where: { id },
      data: { fileSize: head.contentLength },
    });

    this.logger.log(`Confirmed upload for media asset: ${id} (${head.contentLength} bytes)`);
    return updated;
  }

  async updateAltText(id: string, altText: string): Promise<MediaAsset | null> {
    const existing = await this.prisma.mediaAsset.findUnique({ where: { id } });
    if (!existing) return null;

    const updated = await this.prisma.mediaAsset.update({
      where: { id },
      data: { altText },
    });

    await this.invalidateProductCache(existing.productId, existing.variantId);
    this.logger.log(`Updated alt text for media asset: ${id}`);
    return updated;
  }

  async reorder(
    mediaIds: string[],
    scope: { productId?: string; variantId?: string },
  ): Promise<MediaAsset[]> {
    // Verify all IDs belong to the same product/variant
    const assets = await this.prisma.mediaAsset.findMany({
      where: { id: { in: mediaIds } },
      select: { id: true, productId: true, variantId: true },
    });

    if (assets.length !== mediaIds.length) {
      throw new Error('One or more media asset IDs not found');
    }

    for (const asset of assets) {
      if (scope.productId && asset.productId !== scope.productId) {
        throw new Error('All media assets must belong to the same product');
      }
      if (scope.variantId && asset.variantId !== scope.variantId) {
        throw new Error('All media assets must belong to the same variant');
      }
    }

    const updates = mediaIds.map((id, index) =>
      this.prisma.mediaAsset.update({
        where: { id },
        data: { position: index },
      }),
    );

    const result = await this.prisma.$transaction(updates);
    await this.invalidateProductCache(scope.productId, scope.variantId);
    return result;
  }

  async delete(id: string): Promise<boolean> {
    const mediaAsset = await this.prisma.mediaAsset.findUnique({ where: { id } });
    if (!mediaAsset) return false;

    try {
      await this.storage.delete(mediaAsset.url);
    } catch (error) {
      this.logger.warn(`Failed to delete S3 object ${mediaAsset.url}: ${String(error)}`);
    }

    await this.prisma.mediaAsset.delete({ where: { id } });
    await this.invalidateProductCache(mediaAsset.productId, mediaAsset.variantId);
    this.logger.log(`Deleted media asset: ${id}`);
    return true;
  }

  async findByProductId(productId: string): Promise<MediaAsset[]> {
    return this.prisma.mediaAsset.findMany({
      where: { productId, fileSize: { not: null } },
      orderBy: { position: 'asc' },
    });
  }

  async findByVariantId(variantId: string): Promise<MediaAsset[]> {
    return this.prisma.mediaAsset.findMany({
      where: { variantId, fileSize: { not: null } },
      orderBy: { position: 'asc' },
    });
  }

  /** Remove unconfirmed media assets older than the given age (default: 24 hours). */
  async cleanupStale(maxAgeMs: number = 24 * 60 * 60 * 1000): Promise<number> {
    const cutoff = new Date(Date.now() - maxAgeMs);
    const stale = await this.prisma.mediaAsset.findMany({
      where: { fileSize: null, createdAt: { lt: cutoff } },
      select: { id: true, url: true },
    });

    for (const asset of stale) {
      try {
        await this.storage.delete(asset.url);
      } catch {
        // S3 object may not exist — that's fine
      }
    }

    if (stale.length > 0) {
      await this.prisma.mediaAsset.deleteMany({
        where: { id: { in: stale.map((a) => a.id) } },
      });
      this.logger.log(`Cleaned up ${stale.length} stale unconfirmed media assets`);
    }

    return stale.length;
  }

  private async invalidateProductCache(
    productId?: string | null,
    variantId?: string | null,
  ): Promise<void> {
    let resolvedProductId = productId;

    if (!resolvedProductId && variantId) {
      const variant = await this.prisma.productVariant.findUnique({
        where: { id: variantId },
        select: { productId: true },
      });
      resolvedProductId = variant?.productId;
    }

    if (!resolvedProductId) return;

    const product = await this.prisma.product.findUnique({
      where: { id: resolvedProductId },
      select: { id: true, slug: true },
    });

    if (product) {
      await this.productCache.invalidate(product.id, product.slug);
    }
  }

  private resolveMediaType(mimeType: string): 'IMAGE' | 'VIDEO' | 'DOCUMENT' {
    if (mimeType.startsWith('image/')) return 'IMAGE';
    if (mimeType.startsWith('video/')) return 'VIDEO';
    return 'DOCUMENT';
  }
}
