import { MonobankWebhookController } from './monobank-webhook.controller';
import { WebhookProcessorService } from '../services/webhook-processor.service';

describe('MonobankWebhookController', () => {
  let controller: MonobankWebhookController;
  let webhookProcessor: jest.Mocked<WebhookProcessorService>;

  const mockRes = () => {
    const res: Record<string, jest.Mock> = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res as unknown as { status: jest.Mock; json: jest.Mock };
  };

  beforeEach(() => {
    webhookProcessor = {
      process: jest.fn(),
    } as unknown as jest.Mocked<WebhookProcessorService>;

    controller = new MonobankWebhookController(webhookProcessor);
  });

  describe('handleMonobankWebhook', () => {
    it('should process webhook successfully and respond with 200', async () => {
      const rawBody = Buffer.from('{"invoiceId":"inv-1","status":"success"}');
      const req = { rawBody } as unknown as import('express').Request;
      const res = mockRes();
      webhookProcessor.process.mockResolvedValue(undefined);

      await controller.handleMonobankWebhook(
        req,
        res as unknown as import('express').Response,
        'ecdsa-sig-base64',
      );

      expect(webhookProcessor.process).toHaveBeenCalledWith(
        'monobank',
        rawBody,
        'ecdsa-sig-base64',
      );
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({ received: true });
    });

    it('should respond with 400 when rawBody is missing', async () => {
      const req = {} as unknown as import('express').Request;
      const res = mockRes();

      await controller.handleMonobankWebhook(
        req,
        res as unknown as import('express').Response,
        'sig',
      );

      expect(webhookProcessor.process).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'Missing raw body' });
    });

    it('should respond with 400 when signature is missing', async () => {
      const rawBody = Buffer.from('{"invoiceId":"inv-1"}');
      const req = { rawBody } as unknown as import('express').Request;
      const res = mockRes();

      await controller.handleMonobankWebhook(
        req,
        res as unknown as import('express').Response,
        '' as unknown as string,
      );

      expect(webhookProcessor.process).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'Missing signature' });
    });

    it('should respond with 400 when webhook processing throws an Error', async () => {
      const rawBody = Buffer.from('bad body');
      const req = { rawBody } as unknown as import('express').Request;
      const res = mockRes();
      webhookProcessor.process.mockRejectedValue(new Error('Invalid signature'));

      await controller.handleMonobankWebhook(
        req,
        res as unknown as import('express').Response,
        'bad-sig',
      );

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'Webhook processing failed' });
    });

    it('should respond with 400 and "Unknown error" message when non-Error is thrown', async () => {
      const rawBody = Buffer.from('body');
      const req = { rawBody } as unknown as import('express').Request;
      const res = mockRes();
      webhookProcessor.process.mockRejectedValue('string error');

      await controller.handleMonobankWebhook(
        req,
        res as unknown as import('express').Response,
        'sig',
      );

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'Webhook processing failed' });
    });
  });
});
