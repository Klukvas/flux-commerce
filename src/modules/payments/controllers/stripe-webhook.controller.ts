import { Controller, Post, Req, Res, Headers, HttpCode, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { WebhookProcessorService } from '../services/webhook-processor.service.js';

@Controller()
export class StripeWebhookController {
  private readonly logger = new Logger(StripeWebhookController.name);

  constructor(private readonly webhookProcessor: WebhookProcessorService) {}

  @Post('webhooks/stripe')
  @HttpCode(200)
  async handleStripeWebhook(
    @Req() req: Request,
    @Res() res: Response,
    @Headers('stripe-signature') signature: string,
  ): Promise<void> {
    try {
      const rawBody = (req as unknown as { rawBody?: Buffer }).rawBody;
      if (!rawBody) {
        res.status(400).json({ error: 'Missing raw body' });
        return;
      }

      await this.webhookProcessor.process('stripe', rawBody, signature);
      res.status(200).json({ received: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(`Stripe webhook error: ${message}`);
      res.status(400).json({ error: 'Webhook processing failed' });
    }
  }
}
