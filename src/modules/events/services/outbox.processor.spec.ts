import { OutboxProcessor } from './outbox.processor';
import { EventOutboxService } from './event-outbox.service';
import { EventLogService } from './event-log.service';
import { WebhookDeliveryService } from './webhook-delivery.service';

describe('OutboxProcessor', () => {
  let processor: OutboxProcessor;
  let outboxService: jest.Mocked<EventOutboxService>;
  let eventLogService: jest.Mocked<EventLogService>;
  let webhookDeliveryService: jest.Mocked<WebhookDeliveryService>;
  let eventEmitter: { emit: jest.Mock };

  const mockOutboxEvent = {
    id: 'outbox-1',
    aggregateType: 'order',
    aggregateId: 'order-1',
    eventType: 'order.placed',
    eventVersion: 1,
    payload: { orderNumber: 'ORD-001' },
    status: 'PROCESSING',
    attempts: 0,
    lastError: null,
    publishedAt: null,
    createdAt: new Date('2026-02-28T10:00:00Z'),
    updatedAt: new Date('2026-02-28T10:00:00Z'),
  };

  beforeEach(() => {
    outboxService = {
      claimPendingBatch: jest.fn(),
      markPublished: jest.fn(),
      markFailed: jest.fn(),
    } as unknown as jest.Mocked<EventOutboxService>;

    eventLogService = {
      create: jest.fn(),
    } as unknown as jest.Mocked<EventLogService>;

    webhookDeliveryService = {
      fanOut: jest.fn(),
    } as unknown as jest.Mocked<WebhookDeliveryService>;

    eventEmitter = {
      emit: jest.fn(),
    };

    processor = new OutboxProcessor(
      outboxService,
      eventLogService,
      webhookDeliveryService,
      eventEmitter as any,
    );
  });

  describe('process', () => {
    it('should call pollOutbox when job name is poll-outbox', async () => {
      (outboxService.claimPendingBatch as jest.Mock).mockResolvedValue([]);

      await processor.process({ name: 'poll-outbox' } as any);

      expect(outboxService.claimPendingBatch).toHaveBeenCalledWith(50);
    });

    it('should not call pollOutbox for other job names', async () => {
      await processor.process({ name: 'other-job' } as any);

      expect(outboxService.claimPendingBatch).not.toHaveBeenCalled();
    });
  });

  describe('pollOutbox (via process)', () => {
    it('should claim batch, emit events, fan out webhooks, create event log, and mark published', async () => {
      (outboxService.claimPendingBatch as jest.Mock).mockResolvedValue([mockOutboxEvent]);
      (webhookDeliveryService.fanOut as jest.Mock).mockResolvedValue(undefined);
      (eventLogService.create as jest.Mock).mockResolvedValue({});
      (outboxService.markPublished as jest.Mock).mockResolvedValue(undefined);

      await processor.process({ name: 'poll-outbox' } as any);

      expect(outboxService.claimPendingBatch).toHaveBeenCalledWith(50);

      expect(eventEmitter.emit).toHaveBeenCalledWith('order.placed', {
        id: 'outbox-1',
        type: 'order.placed',
        aggregateType: 'order',
        aggregateId: 'order-1',
        payload: { orderNumber: 'ORD-001' },
        occurredAt: mockOutboxEvent.createdAt,
      });

      expect(webhookDeliveryService.fanOut).toHaveBeenCalledWith(mockOutboxEvent);

      expect(eventLogService.create).toHaveBeenCalledWith({
        eventType: 'order.placed',
        aggregateType: 'order',
        aggregateId: 'order-1',
        payload: { orderNumber: 'ORD-001' },
      });

      expect(outboxService.markPublished).toHaveBeenCalledWith('outbox-1');
    });

    it('should do nothing when batch is empty', async () => {
      (outboxService.claimPendingBatch as jest.Mock).mockResolvedValue([]);

      await processor.process({ name: 'poll-outbox' } as any);

      expect(eventEmitter.emit).not.toHaveBeenCalled();
      expect(webhookDeliveryService.fanOut).not.toHaveBeenCalled();
      expect(eventLogService.create).not.toHaveBeenCalled();
      expect(outboxService.markPublished).not.toHaveBeenCalled();
    });

    it('should handle per-event failure by marking failed and continuing batch', async () => {
      const event2 = { ...mockOutboxEvent, id: 'outbox-2', eventType: 'payment.captured' };
      (outboxService.claimPendingBatch as jest.Mock).mockResolvedValue([mockOutboxEvent, event2]);

      // First event fails during fanOut
      (webhookDeliveryService.fanOut as jest.Mock)
        .mockRejectedValueOnce(new Error('Fan out error'))
        .mockResolvedValueOnce(undefined);
      (eventLogService.create as jest.Mock).mockResolvedValue({});
      (outboxService.markPublished as jest.Mock).mockResolvedValue(undefined);
      (outboxService.markFailed as jest.Mock).mockResolvedValue(undefined);

      await processor.process({ name: 'poll-outbox' } as any);

      // First event should be marked failed
      expect(outboxService.markFailed).toHaveBeenCalledWith('outbox-1', 'Fan out error');

      // Second event should be processed normally
      expect(webhookDeliveryService.fanOut).toHaveBeenCalledWith(event2);
      expect(outboxService.markPublished).toHaveBeenCalledWith('outbox-2');
    });

    it('should handle non-Error thrown objects by converting to string', async () => {
      (outboxService.claimPendingBatch as jest.Mock).mockResolvedValue([mockOutboxEvent]);

      // Throw a non-Error value to cover the String(error) branch
      (webhookDeliveryService.fanOut as jest.Mock).mockRejectedValueOnce('string error');
      (outboxService.markFailed as jest.Mock).mockResolvedValue(undefined);

      await processor.process({ name: 'poll-outbox' } as any);

      expect(outboxService.markFailed).toHaveBeenCalledWith('outbox-1', 'string error');
    });
  });
});
