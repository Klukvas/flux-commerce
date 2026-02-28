import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { QUEUE_NAMES } from '../../../common/queue/queue.constants.js';

@Injectable()
export class SearchEventListener {
  private readonly logger = new Logger(SearchEventListener.name);

  constructor(@InjectQueue(QUEUE_NAMES.SEARCH_INDEXING) private readonly queue: Queue) {}

  @OnEvent('product.published')
  async handleProductPublished(payload: { productId: string }): Promise<void> {
    this.logger.log(`Product published event received: ${payload.productId}`);
    try {
      await this.queue.add('index', {
        entityType: 'product',
        entityId: payload.productId,
        action: 'INDEX',
      });
    } catch (error) {
      this.logger.error(
        `Failed to queue index job for product ${payload.productId}: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }
  }

  @OnEvent('product.archived')
  async handleProductArchived(payload: { productId: string }): Promise<void> {
    this.logger.log(`Product archived event received: ${payload.productId}`);
    try {
      await this.queue.add('delete', {
        entityType: 'product',
        entityId: payload.productId,
        action: 'DELETE',
      });
    } catch (error) {
      this.logger.error(
        `Failed to queue delete job for product ${payload.productId}: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }
  }

  @OnEvent('product.deleted')
  async handleProductDeleted(payload: { productId: string }): Promise<void> {
    this.logger.log(`Product deleted event received: ${payload.productId}`);
    try {
      await this.queue.add('delete', {
        entityType: 'product',
        entityId: payload.productId,
        action: 'DELETE',
      });
    } catch (error) {
      this.logger.error(
        `Failed to queue delete job for product ${payload.productId}: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }
  }
}
