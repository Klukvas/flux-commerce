import { WebhookDeliveryProcessor } from './webhook-delivery.processor';
import { WebhookDeliveryService } from './webhook-delivery.service';

describe('WebhookDeliveryProcessor', () => {
  let processor: WebhookDeliveryProcessor;
  let webhookDeliveryService: jest.Mocked<WebhookDeliveryService>;

  beforeEach(() => {
    webhookDeliveryService = {
      deliver: jest.fn(),
    } as unknown as jest.Mocked<WebhookDeliveryService>;

    processor = new WebhookDeliveryProcessor(webhookDeliveryService);
  });

  describe('process', () => {
    it('should call webhookDeliveryService.deliver with deliveryId from job data', async () => {
      (webhookDeliveryService.deliver as jest.Mock).mockResolvedValue(undefined);

      const job = { data: { deliveryId: 'del-123' } } as any;
      await processor.process(job);

      expect(webhookDeliveryService.deliver).toHaveBeenCalledWith('del-123');
    });

    it('should propagate errors from deliver', async () => {
      (webhookDeliveryService.deliver as jest.Mock).mockRejectedValue(
        new Error('Delivery failed'),
      );

      const job = { data: { deliveryId: 'del-456' } } as any;

      await expect(processor.process(job)).rejects.toThrow('Delivery failed');
    });
  });
});
