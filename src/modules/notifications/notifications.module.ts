import { Module } from '@nestjs/common';
import { QueueModule } from '../../common/queue/index.js';
import { NOTIFICATION_CHANNEL_ADAPTER } from './types/notification-channel.interface.js';
import { EmailAdapter } from './adapters/email.adapter.js';
import { TemplateRendererService } from './services/template-renderer.service.js';
import { NotificationService } from './services/notification.service.js';
import { EmailProcessor } from './services/email.processor.js';
import { NotificationEventListener } from './services/notification-event.listener.js';
import { NotificationsResolver } from './resolvers/notifications.resolver.js';

@Module({
  imports: [QueueModule],
  providers: [
    { provide: NOTIFICATION_CHANNEL_ADAPTER, useClass: EmailAdapter },
    TemplateRendererService,
    NotificationService,
    EmailProcessor,
    NotificationEventListener,
    NotificationsResolver,
  ],
  exports: [NotificationService],
})
export class NotificationsModule {}
