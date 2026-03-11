import { Controller, Post, Req, Res, Headers, HttpCode, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { WebhookProcessorService } from '../services/webhook-processor.service.js';

@Controller()
export class MonobankWebhookController {
  private readonly logger = new Logger(MonobankWebhookController.name);

  constructor(private readonly webhookProcessor: WebhookProcessorService) {}

  @Post('webhooks/monobank')
  @HttpCode(200)
  async handleMonobankWebhook(
    @Req() req: Request,
    @Res() res: Response,
    @Headers('x-sign') signature: string,
  ): Promise<void> {
    try {
      const rawBody = (req as unknown as { rawBody?: Buffer }).rawBody;
      if (!rawBody) {
        res.status(400).json({ error: 'Missing raw body' });
        return;
      }

      if (!signature) {
        res.status(400).json({ error: 'Missing signature' });
        return;
      }

      await this.webhookProcessor.process('monobank', rawBody, signature);
      res.status(200).json({ received: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(`Monobank webhook error: ${message}`);
      res.status(400).json({ error: 'Webhook processing failed' });
    }
  }
}
