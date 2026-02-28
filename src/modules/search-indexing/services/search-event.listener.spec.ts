import { SearchEventListener } from './search-event.listener';
import type { Queue } from 'bullmq';

describe('SearchEventListener', () => {
  let listener: SearchEventListener;
  let queue: jest.Mocked<Queue>;

  beforeEach(() => {
    queue = {
      add: jest.fn().mockResolvedValue({ id: 'job-1' }),
    } as unknown as jest.Mocked<Queue>;

    listener = new SearchEventListener(queue);
  });

  describe('handleProductPublished', () => {
    it('should queue an INDEX job for the published product', async () => {
      await listener.handleProductPublished({ productId: 'prod-1' });

      expect(queue.add).toHaveBeenCalledWith('index', {
        entityType: 'product',
        entityId: 'prod-1',
        action: 'INDEX',
      });
    });

    it('should not throw when queue.add fails', async () => {
      queue.add.mockRejectedValue(new Error('Queue unavailable'));

      await expect(
        listener.handleProductPublished({ productId: 'prod-1' }),
      ).resolves.not.toThrow();
    });
  });

  describe('handleProductArchived', () => {
    it('should queue a DELETE job for the archived product', async () => {
      await listener.handleProductArchived({ productId: 'prod-2' });

      expect(queue.add).toHaveBeenCalledWith('delete', {
        entityType: 'product',
        entityId: 'prod-2',
        action: 'DELETE',
      });
    });

    it('should not throw when queue.add fails', async () => {
      queue.add.mockRejectedValue(new Error('Queue unavailable'));

      await expect(
        listener.handleProductArchived({ productId: 'prod-2' }),
      ).resolves.not.toThrow();
    });
  });

  describe('handleProductDeleted', () => {
    it('should queue a DELETE job for the deleted product', async () => {
      await listener.handleProductDeleted({ productId: 'prod-3' });

      expect(queue.add).toHaveBeenCalledWith('delete', {
        entityType: 'product',
        entityId: 'prod-3',
        action: 'DELETE',
      });
    });

    it('should not throw when queue.add fails', async () => {
      queue.add.mockRejectedValue(new Error('Queue down'));

      await expect(
        listener.handleProductDeleted({ productId: 'prod-3' }),
      ).resolves.not.toThrow();
    });
  });
});
