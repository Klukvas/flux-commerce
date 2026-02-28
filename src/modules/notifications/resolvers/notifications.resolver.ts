import { Resolver, Query, Args, Int } from '@nestjs/graphql';
import { Roles } from '../../../common/decorators/roles.decorator.js';
import { NotificationMessageModel } from '../models/notification-message.model.js';
import { NotificationTemplateModel } from '../models/notification-template.model.js';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { NotificationService } from '../services/notification.service.js';

@Resolver(() => NotificationMessageModel)
export class NotificationsResolver {
  constructor(
    private readonly notificationService: NotificationService,
    private readonly prisma: PrismaService,
  ) {}

  @Roles('admin', 'superadmin')
  @Query(() => [NotificationMessageModel])
  async notificationMessages(
    @Args('first', { type: () => Int, nullable: true, defaultValue: 20 }) first?: number,
    @Args('channel', { nullable: true }) channel?: string,
    @Args('status', { nullable: true }) status?: string,
  ): Promise<NotificationMessageModel[]> {
    const messages = await this.notificationService.list(first, channel, status);
    return messages as unknown as NotificationMessageModel[];
  }

  @Roles('admin', 'superadmin')
  @Query(() => NotificationMessageModel, { nullable: true })
  async notificationMessage(
    @Args('id') id: string,
  ): Promise<NotificationMessageModel | null> {
    const message = await this.notificationService.findById(id);
    return message as unknown as NotificationMessageModel | null;
  }

  @Roles('admin', 'superadmin')
  @Query(() => [NotificationTemplateModel])
  async notificationTemplates(): Promise<NotificationTemplateModel[]> {
    const templates = await this.prisma.notificationTemplate.findMany({
      orderBy: { slug: 'asc' },
    });
    return templates as unknown as NotificationTemplateModel[];
  }
}
