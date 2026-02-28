import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { QUEUE_NAMES } from '../../../common/queue/queue.constants.js';
import {
  NOTIFICATION_CHANNEL_ADAPTER,
  type NotificationChannelAdapter,
} from '../types/notification-channel.interface.js';

@Processor(QUEUE_NAMES.EMAIL)
export class EmailProcessor extends WorkerHost {
  private readonly logger = new Logger(EmailProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(NOTIFICATION_CHANNEL_ADAPTER)
    private readonly adapter: NotificationChannelAdapter,
  ) {
    super();
  }

  async process(job: Job<{ messageId: string }>): Promise<void> {
    const { messageId } = job.data;

    const message = await this.prisma.notificationMessage.findUnique({
      where: { id: messageId },
    });

    if (!message) {
      this.logger.warn(`Notification message ${messageId} not found`);
      return;
    }

    if (message.status !== 'PENDING') {
      this.logger.debug(`Message ${messageId} already processed (${message.status})`);
      return;
    }

    try {
      const result = await this.adapter.send({
        to: message.recipient,
        subject: message.subject ?? '',
        html: message.body,
      });

      await this.prisma.notificationMessage.update({
        where: { id: messageId },
        data: {
          status: 'SENT',
          sentAt: new Date(),
        },
      });

      await this.prisma.notificationLog.create({
        data: {
          notificationMessageId: messageId,
          event: 'SENT',
          providerResponse: { messageId: result.messageId, accepted: result.accepted },
        },
      });

      this.logger.debug(`Email sent: ${messageId} → ${message.recipient}`);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);

      await this.prisma.notificationMessage.update({
        where: { id: messageId },
        data: { status: 'FAILED' },
      });

      await this.prisma.notificationLog.create({
        data: {
          notificationMessageId: messageId,
          event: 'FAILED',
          errorMessage,
        },
      });

      this.logger.error(`Failed to send email ${messageId}: ${errorMessage}`);
      throw error; // Re-throw for BullMQ retry
    }
  }
}
