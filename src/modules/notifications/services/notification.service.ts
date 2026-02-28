import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import type { Queue } from 'bullmq';
import type { NotificationMessage, Prisma } from '@prisma/client';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { QUEUE_NAMES } from '../../../common/queue/queue.constants.js';
import { TemplateRendererService } from './template-renderer.service.js';

export interface SendEmailParams {
  readonly recipient: string;
  readonly templateSlug: string;
  readonly context: Record<string, unknown>;
}

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly templateRenderer: TemplateRendererService,
    @InjectQueue(QUEUE_NAMES.EMAIL) private readonly emailQueue: Queue,
  ) {}

  async sendEmail(params: SendEmailParams): Promise<NotificationMessage> {
    // Find template
    const template = await this.prisma.notificationTemplate.findFirst({
      where: {
        slug: params.templateSlug,
        channel: 'EMAIL',
        locale: 'en',
        isActive: true,
      },
    });

    // Render subject and body
    const subject = template?.subjectTemplate
      ? this.templateRenderer.renderSubject(template.subjectTemplate, params.context)
      : params.templateSlug;

    let body: string;
    try {
      body = this.templateRenderer.render(params.templateSlug, params.context);
    } catch {
      // Fall back to template body from database if file template not found
      body = template?.bodyTemplate ?? JSON.stringify(params.context);
    }

    // Create notification message
    const message = await this.prisma.notificationMessage.create({
      data: {
        templateId: template?.id,
        channel: 'EMAIL',
        recipient: params.recipient,
        subject,
        body,
        status: 'PENDING',
        context: params.context as Prisma.InputJsonValue,
      },
    });

    // Log QUEUED event
    await this.prisma.notificationLog.create({
      data: {
        notificationMessageId: message.id,
        event: 'QUEUED',
      },
    });

    // Enqueue for async delivery
    await this.emailQueue.add('send-email', { messageId: message.id });

    this.logger.debug(
      `Queued email to ${params.recipient} (template: ${params.templateSlug}, message: ${message.id})`,
    );

    return message;
  }

  async findById(id: string): Promise<NotificationMessage | null> {
    return this.prisma.notificationMessage.findUnique({
      where: { id },
      include: { logs: { orderBy: { createdAt: 'desc' } } },
    });
  }

  async list(
    first: number = 20,
    channel?: string,
    status?: string,
  ): Promise<NotificationMessage[]> {
    const where: Prisma.NotificationMessageWhereInput = {};
    if (channel) where.channel = channel as never;
    if (status) where.status = status as never;

    return this.prisma.notificationMessage.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: Math.min(first, 100),
      include: { logs: { orderBy: { createdAt: 'desc' } } },
    });
  }
}
