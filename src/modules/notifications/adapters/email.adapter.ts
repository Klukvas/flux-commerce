import { Injectable, Logger } from '@nestjs/common';
import { createTransport, type Transporter } from 'nodemailer';
import type SMTPTransport from 'nodemailer/lib/smtp-transport/index.js';
import { AppConfigService } from '../../../common/config/config.service.js';
import type { NotificationChannelAdapter } from '../types/notification-channel.interface.js';

@Injectable()
export class EmailAdapter implements NotificationChannelAdapter {
  readonly channelType = 'EMAIL';
  private readonly logger = new Logger(EmailAdapter.name);
  private transporter: Transporter<SMTPTransport.SentMessageInfo> | null = null;
  private readonly defaultFrom: string;

  constructor(private readonly config: AppConfigService) {
    this.defaultFrom = config.get('SMTP_FROM');
  }

  async send(params: {
    readonly to: string;
    readonly subject: string;
    readonly html: string;
    readonly from?: string;
  }): Promise<{ messageId: string; accepted: boolean }> {
    const transport = this.getTransporter();

    const result = await transport.sendMail({
      from: params.from ?? this.defaultFrom,
      to: params.to,
      subject: params.subject,
      html: params.html,
    });

    this.logger.debug(`Email sent to ${params.to}, messageId: ${result.messageId}`);

    return {
      messageId: result.messageId,
      accepted: Array.isArray(result.accepted) ? result.accepted.length > 0 : false,
    };
  }

  private getTransporter(): Transporter<SMTPTransport.SentMessageInfo> {
    if (this.transporter) return this.transporter;

    const host = this.config.get('SMTP_HOST');
    const port = this.config.get('SMTP_PORT');
    const user = this.config.get('SMTP_USER');
    const pass = this.config.get('SMTP_PASS');

    this.transporter = createTransport({
      host,
      port,
      ...(user && pass ? { auth: { user, pass } } : {}),
    });

    return this.transporter;
  }
}
