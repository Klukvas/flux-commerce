import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { StorageService } from '../../../common/storage/storage.service.js';
import { ProductCacheService } from './product-cache.service.js';

interface ProductEventPayload {
  readonly productId: string;
  readonly slug: string;
}

interface MediaCleanupPayload {
  readonly productId: string;
}

@Injectable()
export class CatalogCacheListener {
  private readonly logger = new Logger(CatalogCacheListener.name);

  constructor(
    private readonly productCache: ProductCacheService,
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  @OnEvent('product.published')
  async handleProductPublished(payload: ProductEventPayload): Promise<void> {
    await this.invalidateProduct(payload);
  }

  @OnEvent('product.archived')
  async handleProductArchived(payload: ProductEventPayload): Promise<void> {
    await this.invalidateProduct(payload);
  }

  @OnEvent('product.deleted')
  async handleProductDeleted(payload: ProductEventPayload): Promise<void> {
    await this.invalidateProduct(payload);
  }

  @OnEvent('product.media-cleanup')
  async handleMediaCleanup(payload: MediaCleanupPayload): Promise<void> {
    try {
      const assets = await this.prisma.mediaAsset.findMany({
        where: {
          OR: [{ productId: payload.productId }, { variant: { productId: payload.productId } }],
        },
        select: { id: true, url: true },
      });

      for (const asset of assets) {
        try {
          await this.storage.delete(asset.url);
        } catch {
          // S3 object may not exist — swallow
        }
      }

      if (assets.length > 0) {
        await this.prisma.mediaAsset.deleteMany({
          where: { id: { in: assets.map((a) => a.id) } },
        });
        this.logger.log(
          `Cleaned up ${assets.length} media assets for deleted product: ${payload.productId}`,
        );
      }
    } catch (error) {
      this.logger.error(
        `Failed to clean up media for product ${payload.productId}: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }
  }

  private async invalidateProduct(payload: ProductEventPayload): Promise<void> {
    try {
      await this.productCache.invalidate(payload.productId, payload.slug);
      this.logger.debug(`Cache invalidated for product: ${payload.productId}`);
    } catch (error) {
      this.logger.error(
        `Failed to invalidate product cache for ${payload.productId}: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }
  }
}
