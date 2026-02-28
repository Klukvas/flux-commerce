import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { StorageService } from '../../../common/storage/storage.service.js';
import { generateId } from '../../../common/utils/generate-id.js';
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
  ) {}

  async requestUpload(input: RequestUploadInput): Promise<UploadResult> {
    const fileId = generateId();
    const extension = input.fileName.split('.').pop() ?? '';
    const s3Key = `media/${fileId}${extension ? `.${extension}` : ''}`;

    const maxPosition = await this.prisma.mediaAsset.aggregate({
      _max: { position: true },
      where: {
        ...(input.productId && { productId: input.productId }),
        ...(input.variantId && { variantId: input.variantId }),
      },
    });

    const mediaAsset = await this.prisma.mediaAsset.create({
      data: {
        url: s3Key,
        mimeType: input.mimeType,
        productId: input.productId,
        variantId: input.variantId,
        position: (maxPosition._max.position ?? -1) + 1,
        type: this.resolveMediaType(input.mimeType),
      },
    });

    const uploadUrl = await this.storage.getSignedUploadUrl(s3Key, input.mimeType);

    this.logger.log(`Requested upload for media asset: ${mediaAsset.id}`);
    return { mediaAsset, uploadUrl };
  }

  async confirmUpload(id: string): Promise<MediaAsset | null> {
    const mediaAsset = await this.prisma.mediaAsset.findUnique({ where: { id } });
    if (!mediaAsset) return null;

    // Verify the file exists in S3 via a HEAD check
    const exists = await this.storage.exists(mediaAsset.url).catch(() => false);
    if (!exists) {
      this.logger.warn(`S3 object not found for media asset ${id}: ${mediaAsset.url}`);
      return null;
    }

    this.logger.log(`Confirmed upload for media asset: ${id}`);
    return mediaAsset;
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

    return this.prisma.$transaction(updates);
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
    this.logger.log(`Deleted media asset: ${id}`);
    return true;
  }

  async findByProductId(productId: string): Promise<MediaAsset[]> {
    return this.prisma.mediaAsset.findMany({
      where: { productId },
      orderBy: { position: 'asc' },
    });
  }

  async findByVariantId(variantId: string): Promise<MediaAsset[]> {
    return this.prisma.mediaAsset.findMany({
      where: { variantId },
      orderBy: { position: 'asc' },
    });
  }

  private resolveMediaType(mimeType: string): 'IMAGE' | 'VIDEO' | 'DOCUMENT' {
    if (mimeType.startsWith('image/')) return 'IMAGE';
    if (mimeType.startsWith('video/')) return 'VIDEO';
    return 'DOCUMENT';
  }
}
